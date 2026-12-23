// 특성 칩의 설명 창이 본문의 밑줄 참조와 같은 창(.reflink-balloon)으로 뜨는지 본다.
// 사용(dev 폴더에서): sh tools/oracle/serve.zsh 로 서빙한 뒤  node tools/trait_tip_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { launch, openPage, HERE } from './oracle/lib.mjs';
const save = JSON.parse(fs.readFileSync(path.join(HERE, 'golden', 'fighter-05.json'), 'utf8')).save;
const b = await launch();
try {
  const { p, log } = await openPage(b);
  const balloon = () => p.evaluate(() => { const n = document.querySelector('.reflink-balloon'); return n && n.style.display !== 'none' ? { text: n.textContent, close: !!n.querySelector('.reflink-close'), pe: n.style.pointerEvents } : null; });
  for (const width of [1304, 390]) {
    await p.setViewport({ width, height: 850, isMobile: width < 900, hasTouch: width < 900 });
    await p.evaluate(d => { selectMode('player'); _resetSheetForSwitch(); loadData(d); _rebuildAllUI(); recalcAll(); }, save);
    await new Promise(r => setTimeout(r, 400));
    // 화면에 보이는 특성 칩 하나(무기 카드)
    const sel = await p.evaluate(async () => {
      const seen = () => [...document.querySelectorAll('.trait-tag[data-trait]')].find(n => n.offsetParent && n.getBoundingClientRect().width);
      const tabs = [...document.querySelectorAll('#right-tabs [data-tab], .bnav-btn[data-tab]')].filter(n => n.offsetParent);
      for (let i = 0; !seen() && i < tabs.length; i++) { tabs[i].click(); await new Promise(r => setTimeout(r, 250)); }
      const t = seen();
      if (!t) return null; t.id = 'tt-probe'; t.scrollIntoView({ block: 'center' }); return { label: t.textContent, children: t.children.length };
    });
    assert.ok(sel, width + 'px: 설명이 있는 특성 칩이 화면에 있어야 한다');
    assert.equal(sel.children, 0, '칩 안에 옛 풍선이 들어 있지 않다');
    assert.equal(await p.$$eval('.trait-balloon', n => n.length), 0);
    if (width >= 900) {
      await p.hover('#tt-probe');
      const h = await balloon();
      assert.ok(h && h.text.includes(sel.label) && !h.close && h.pe === 'none', '호버 = 미리보기');
      await p.mouse.move(2, 2);
      assert.equal(await balloon(), null, '벗어나면 닫힌다');
    }
    // 칩이 든 줄의 클릭으로 번지지 않는다
    await p.evaluate(() => { window.__rowClicks = 0; document.getElementById('tt-probe').parentElement.addEventListener('click', () => window.__rowClicks++, { once: true }); });
    if (width >= 900) await p.click('#tt-probe'); else await p.tap('#tt-probe');
    const pin = await balloon();
    assert.ok(pin && pin.text.includes(sel.label) && pin.close && pin.pe === 'auto', width + 'px: 누르면 고정되고 닫기 단추가 있다');
    assert.ok(pin.text.replace(sel.label, '').trim().length > 5, '설명이 들어 있다');
    assert.equal(await p.evaluate(() => window.__rowClicks), 0, '줄의 클릭으로 번지지 않는다');
    await p.evaluate(() => document.querySelector('.reflink-close').click());
    assert.equal(await balloon(), null, '닫기 단추로 닫힌다');
    console.log(width + 'px 특성 칩 설명 창 통과 (' + sel.label + ')');
  }
  assert.deepEqual(log.filter(l => l.startsWith('PAGEERR')), []);
} finally { await b.close(); }
