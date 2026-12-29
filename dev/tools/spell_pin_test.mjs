// 주문 탭에서 칸을 누르면 골라 둔 주문이 맨 위에 있고 구분선이 있는가(준비형, 레퍼토리형, 캔트립).  node tools/spell_pin_test.mjs [너비] ; SHOTS=폴더
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const SH = process.env.SHOTS; if (SH) fs.mkdirSync(SH, { recursive: true });
const b = await launch(), wait = ms => new Promise(r => setTimeout(r, ms));
try {
  {
    const width = +(process.argv[2] || 1280);
    const mobile = width < 901, { p } = await openPage(b), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.setViewport({ width, height: 820, isMobile: mobile, hasTouch: mobile });
    await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 });
    await p.evaluate(() => { try { selectMode('player'); } catch (e) {} localStorage.removeItem('pf-picker-sort'); });
    const see = () => p.evaluate(m => { const k = [...document.getElementById('modal-options').children], r = k.filter(e => e.classList.contains('ps-choice'));
      const d = m ? document.querySelector('#modal-options .ps-preview') : document.getElementById('modal-detail');
      return { order: k.filter(e => !e.classList.contains('ps-preview')).slice(0, 3).map(e => e.classList.contains('opt-section-header') ? '#' + e.textContent : e.dataset.id), heads: k.filter(e => e.classList.contains('opt-section-header')).map(e => e.textContent),
        ids: r.map(e => e.dataset.id), sel: r.findIndex(e => e.classList.contains('selected')), detail: !!d && d.innerText.length > 30, ok: !document.querySelector('#modal-overlay .picker-apply').disabled, count: +(document.querySelector('.pt-count')?.textContent || '').replace(/\D/g, ''), top: document.getElementById('modal-options').getBoundingClientRect().top <= k[0].getBoundingClientRect().top + 1 }; }, mobile);
    for (const cls of ['wizard', 'cleric', 'sorcerer']) {
      await p.evaluate(cls => { closeModal(); state.preparedSpells = {}; state.selectedClass = PF2eClass.getClassLegacy(cls); applyClassDefaults(state.selectedClass); const L = SUBCLASS_DB.filter(s => s.class_id === cls); state.selectedSubclass = L[0]; document.getElementById('f-level').value = 5; onLevelChange(); switchTab('spells'); }, cls); await wait(300);
      for (const [rank, label] of [[0, '캔트립'], [1, '1랭크']]) {
        const open = n => p.evaluate(([r, n]) => { const e = [...document.querySelectorAll('#panel-spells .ps-pick')].filter(e => !e.closest('.ps-fixed') && new RegExp(r ? r + '랭크 주문 선택' : '캔트립 선택').test(e.getAttribute('aria-label') || e.title)); e[n].click(); }, [rank, n]);
        await open(0); await wait(200); let a = await see(); assert.ok(!a.heads.includes('현재 선택'), '빈 칸');
        const id = a.ids[7]; await p.evaluate(id => document.querySelector(`#modal-options [data-id="${id}"] .ps-option`).click(), id); await wait(60);
        await p.evaluate(() => document.querySelector('#modal-overlay .picker-apply').click()); await wait(200);
        await open(0); await wait(250); a = await see(); if (SH) await p.screenshot({ path: `${SH}/${width}-${cls}-${rank}.png` });
        assert.deepEqual(a.order.slice(0, 2), ['#현재 선택', id], cls + label); assert.equal(a.order[2], '#고를 수 있는 주문'); assert.equal(a.sel, 0); assert.ok(a.detail && a.ok && a.top, JSON.stringify(a.detail + ' ' + a.ok + ' ' + a.top)); assert.equal(new Set(a.ids).size, a.ids.length, '겹침'); assert.equal(a.count, a.ids.length, '개수');
        // 다른 줄을 눌러도 순서는 그대로, 안 맞는 검색이면 사라지고, 그 이름이면 다시 맨 위
        await p.evaluate(() => document.querySelectorAll('#modal-options .ps-option')[2].click()); await wait(60); assert.deepEqual((await see()).ids, a.ids);
        const find = async q => { await p.evaluate(q => { const s = document.getElementById('modal-search'); s.value = q; s.dispatchEvent(new Event('input')); }, q); return see(); };
        assert.deepEqual((await find('없는말없는말')).heads, []); assert.equal((await find(await p.evaluate(id => getSpell(id).name_ko, id))).order[0], '#현재 선택');
        // 아래쪽 줄을 눌러도 위에 붙은 구분선에 가리지 않는다
        await find(''); for (const n of [5, a.ids.length - 2]) { await p.evaluate(n => document.querySelectorAll('#modal-options .ps-option')[n].click(), n); await wait(60);
          assert.ok(await p.evaluate(() => { const L = document.querySelector('#modal-options .ps-choice.selected'), r = L.getBoundingClientRect(); return [r.top + 3, r.bottom - 3].every(y => L.contains(document.elementFromPoint(r.x + 14, y))) || innerWidth > 900; }), n + '번째 줄이 가림'); }
        // 바꾸면 새 것이 맨 위
        const n = await find(''); await p.evaluate(id => document.querySelector(`#modal-options [data-id="${id}"] .ps-option`).click(), n.ids[3]); await p.evaluate(() => document.querySelector('#modal-overlay .picker-apply').click()); await wait(200); await open(0); await wait(200); assert.equal((await see()).ids[0], n.ids[3]); await p.evaluate(() => closeModal());
        console.log('ok', width, cls, label, a.ids.length + '개', a.heads.join(' / '));
      }
    }
    assert.deepEqual(errs, []);
  }
} finally { await Promise.race([b.close(), wait(5000)]); b.process()?.kill('SIGKILL'); }
process.exit(0);
