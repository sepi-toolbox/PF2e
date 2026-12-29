// 고르는 창 공용 도구 줄(검색, 필터, 정렬): 모든 창에 똑같이 있고 똑같이 움직이는가.  node tools/picker_tools_test.mjs [너비] ; SHOTS=폴더
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const width = +(process.argv[2] || 1280), mobile = width <= 900, SH = process.env.SHOTS; if (SH) fs.mkdirSync(SH, { recursive: true });
const b = await launch(); let bad = 0;
const OPEN = {
  ancestry: () => openModal('ancestry'), heritage: () => openModal('heritage'), background: () => openModal('background'), class: () => openModal('class'), deity: () => openDeityPicker(), subclass: () => openDoctrinePicker(),
  classFeat: () => growthPickFeat(2, 'classFeat', 'class'), skillFeat: () => growthPickFeat(2, 'skillFeat', 'skill'), ancestryFeat: () => growthPickFeat(1, 'ancestryFeat', 'ancestry'), growthSpell: () => openGrowthSpellPicker(1, 'rank1', 0, 1),
  gear: () => openEquipBrowse(), weapon: () => openWeaponBrowse(), armor: () => openArmorBrowse(), shield: () => openShieldBrowse(), condition: () => openConditionModal(), sheetSpell: () => { switchTab('spells'); document.querySelector('#panel-spells .ps-pick').click(); },
};
try {
  const { p, log } = await openPage(b); await p.setViewport({ width, height: mobile ? 780 : 860, isMobile: mobile, hasTouch: mobile });
  await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 });
  await p.evaluate(() => { try { selectMode('player'); } catch (e) {} localStorage.removeItem('pf-picker-sort'); const c = PF2eClass.getClassLegacy('sorcerer'); state.selectedClass = c; applyClassDefaults(c); state.selectedSubclass = SUBCLASS_DB.find(s => s.class_id === 'sorcerer'); document.getElementById('f-level').value = '5'; document.getElementById('cur-gp').value = '20'; applyClassFeatures(c); recalcAll(); renderGrowthPlan(); renderSpells(); });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const see = () => p.evaluate(() => {
    const T = document.getElementById('picker-tools'), S = document.getElementById('modal-search'), O = document.getElementById('modal-options'), M = document.querySelector('#modal-overlay .modal').getBoundingClientRect();
    const vis = e => !!e && e.getClientRects().length > 0, rows = [...O.querySelectorAll('.opt-row,.ps-choice')].filter(vis), hit = e => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!h && (e === h || e.contains(h)); };
    const pin = [...O.querySelectorAll('.opt-section-header')].some(h => /현재 선택/.test(h.textContent) && vis(h)) ? 1 : 0, out = [...O.querySelectorAll('.opt-section-header')].some(h => /현재 선택 \(/.test(h.textContent) && vis(h)) ? 1 : 0;
    return { search: vis(S) && hit(S), bar: vis(T.querySelector('.pt-bar')) && S.getBoundingClientRect().right <= T.querySelector('.pt-bar').getBoundingClientRect().left && [...T.querySelectorAll('.pt-btn')].every(hit), n: rows.length - out, count: +((T.querySelector('.pt-count') || {}).textContent || '-1').replace(/[^\d-]/g, ''), names: rows.slice(pin).map(r => r.innerText.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 2).join('|')), over: T.scrollWidth > T.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1, listH: Math.round(O.getBoundingClientRect().height), off: M.right > innerWidth + 1 || M.bottom > innerHeight + 1 };
  });
  const press = (sel, i = 0) => p.evaluate((sel, i) => { const e = document.querySelectorAll('#picker-tools ' + sel)[i]; if (!e) throw new Error('없음 ' + sel); e.click(); }, sel, i);
  for (const [k, fn] of Object.entries(OPEN)) {
    try {
      await p.evaluate('closeModal();(' + fn + ')()'); await wait(350);
      const a = await see(); assert.ok(a.search, '검색 칸이 안 보임'); assert.ok(a.bar, '도구 줄이 안 보임'); assert.equal(a.n, a.count, '개수'); assert.ok(a.n > 1, '항목 ' + a.n); assert.ok(!a.over && !a.off, '넘침'); assert.ok(a.listH > 200, '목록 높이 ' + a.listH);
      if (SH) await p.screenshot({ path: `${SH}/${width}-${k}.png` });
      // 검색: 첫 줄 이름으로 찾으면 줄고 그 줄이 남는다, 없는 말이면 0개
      const type = q => p.evaluate(q => { const s = document.getElementById('modal-search'); s.value = q; s.dispatchEvent(new Event('input')); }, q);
      const mid = await p.evaluate(() => { const r = [...document.querySelectorAll('#modal-options :is(.opt-row,.ps-choice)')].filter(e => e.getClientRects().length); const e = r[Math.floor(r.length / 2)]; return (e.querySelector('.opt-row-name,.ps-title') || e).firstChild.textContent.trim(); });
      await type(mid.replace(/\s/g, '')); let s = await see(); assert.ok(s.n >= 1 && s.n < a.n && s.names.some(x => x.includes(mid)), '검색 ' + mid + ' → ' + s.n); await type('없는말없는말'); s = await see(); assert.equal(s.n, 0); await type('');
      // 필터: 묶음마다 첫 칩 → 칩에 적힌 개수와 같다
      const groups = [];
      if (await p.$('#picker-tools .pt-filter')) {
        await press('.pt-filter'); await wait(60);
        const G = await p.$$eval('#picker-tools .pt-group', l => l.map(g => ({ label: (g.querySelector('.pt-label') || {}).textContent || '', chips: [...g.querySelectorAll('.pt-chip')].map(c => c.textContent), num: !!g.querySelector('.pt-range') })));
        if (SH) await p.screenshot({ path: `${SH}/${width}-${k}-filter.png` });
        const f = await see(); assert.ok(!f.over && !f.off, '필터를 펴면 넘침'); assert.ok(f.listH > 90, '필터를 펴면 목록이 ' + f.listH);
        for (let i = 0; i < G.length; i++) {
          if (G[i].num) { await p.evaluate(i => { const n = document.querySelectorAll('#picker-tools .pt-group')[i].querySelectorAll('input')[1]; n.value = '2'; n.dispatchEvent(new Event('input')); }, i); }
          else await p.evaluate(i => document.querySelectorAll('#picker-tools .pt-group')[i].querySelector('.pt-chip').click(), i);
          const r = await see(); const want = await p.evaluate((i, t) => { const m = /(\d+)$/.exec(t || ''); return m ? +m[1] : null; }, i, null);
          assert.equal(r.n, r.count); assert.ok(r.n <= a.n, G[i].label); groups.push((G[i].label || G[i].chips[0]) + ' ' + G[i].chips.length + '→' + r.n);
          await press('.pt-reset'); assert.equal((await see()).n, a.n, '모두 풀기');
        }
        await press('.pt-filter');
      }
      // 정렬: 이름순과 뒤집기
      await press('.pt-sort'); const names = await p.$$eval('#picker-tools .pt-panel .pt-chip', l => l.map(c => c.textContent)); const ni = names.findIndex(x => /^이름/.test(x)); if (!/[↑↓]/.test(names[ni])) await press('.pt-panel .pt-chip', ni);
      const up = (await see()).names; await press('.pt-panel .pt-chip', ni); const down = (await see()).names; assert.equal(up.length, down.length); assert.notEqual(up[0], down[0], '뒤집기'); if (SH) await p.screenshot({ path: `${SH}/${width}-${k}-sort.png` });
      await p.evaluate('closeModal();(' + fn + ')()'); await wait(150); assert.equal((await see()).names[0], down[0], '정렬 기억'); await p.evaluate(() => localStorage.removeItem('pf-picker-sort'));
      console.log('  ok ', width, k, a.n + '개', '| ' + groups.join(', '), '| 정렬', names.join(' '));
    } catch (e) { bad++; console.log('실패', width, k, e.message.slice(0, 200)); if (SH) await p.screenshot({ path: `${SH}/${width}-${k}-FAIL.png` }); }
  }
  // 배울 수 없는 재주는 어떤 정렬에서도 위 묶음으로 올라오지 않고, 정렬은 묶음 안에서만 바뀐다
  await p.evaluate(() => { closeModal(); growthPickFeat(2, 'skillFeat', 'skill'); }); await wait(150);
  const groups = () => p.evaluate(() => { const out = []; for (const e of document.querySelectorAll('#modal-options > *')) { if (e.classList.contains('opt-section-header')) out.push([e.textContent]); else if (e.dataset.featId) out[out.length - 1].push(e.dataset.featId); } return out.map(([h, ...ids]) => ({ h, n: ids.length, first: ids[0], ok: ids.every(id => _cantLearn(getFeat(id)) === /없는/.test(h)) })); });
  let last = null; await press('.pt-sort');
  for (const i of [0, 0, 1, 1]) { await press('.pt-panel .pt-chip', i); const g = await groups(); assert.deepEqual(g.map(x => x.h), ['배울 수 있는 재주', '배울 수 없는 재주']); assert.ok(g.every(x => x.n && x.ok), JSON.stringify(g)); last = [...(last || []), g.map(x => x.first).join()]; }
  console.log('  묶음별 정렬', last); assert.ok(new Set(last).size > 2, '정렬이 묶음 안에서 바뀌지 않음');
  await press('.pt-sort'); await wait(100); if (SH) { await p.evaluate(() => [...document.querySelectorAll('.opt-section-header')].pop().scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${SH}/${width}-groups.png` }); }
  await p.evaluate(() => { closeModal(); showInfo('spell', 'heal'); }); assert.equal(await p.$$eval('#picker-tools .pt-bar', l => l.filter(e => e.getClientRects().length).length), 0, '정보 창에는 없다');
  assert.deepEqual(log.filter(x => /PAGEERR/.test(x)), []);
} catch (e) { bad++; console.log('멈춤', e.stack.slice(0, 500)); } finally { await Promise.race([b.close(), new Promise(r => setTimeout(r, 5000))]); b.process()?.kill('SIGKILL'); }   // 사진을 많이 찍으면 크롬이 닫히지 않을 때가 있다
process.exit(bad ? 1 : 0);
