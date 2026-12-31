// 로컬 개발판에서 node tools/traits_line_test.mjs
// 감각과 저항이 적히는 자리, 지팡이 카드의 충전 단추를 본다.
//   PC: 감각과 저항이 오른쪽 상태 상자(#summary-effects)의 같은 묶음(#sheet-traits)에 놓인다. 둘 다 없으면 묶음째 숨는다.
//   폰: 감각은 공격 탭의 지각 아래, 저항은 방어 탭의 HP 아래(구분선 있음).
//   지팡이: 무기 카드에 충전 단추가 있고 누르면 하나 줄어든다(정보 창과 같은 단추).
import { launch, openPage, HERE } from './oracle/lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const golden = n => JSON.parse(fs.readFileSync(path.join(HERE, 'golden', n + '.json'))).save;
const w = n => new Promise(r => setTimeout(r, n));
let ok = 0, bad = 0;
const check = (name, cond, got) => { if (cond) ok++; else { bad++; console.log('  틀림: ' + name + (got !== undefined ? ' → ' + JSON.stringify(got) : '')); } };
const load = (p, save) => p.evaluate(async d => { _resetSheetForSwitch(); loadData(d); await new Promise(r => setTimeout(r, 300)); _rebuildAllUI(); recalcAll(); }, save);
const where = p => p.evaluate(() => {
  const q = id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return { parent: e.parentElement.id, panel: (e.closest('.panel') || {}).id || '', shown: r.width > 0 && r.height > 0, top: Math.round(r.top), text: e.innerText.replace(/\s+/g, ' ').trim() }; };
  const line = document.getElementById('sheet-traits');
  return { senses: q('sheet-senses'), resist: q('resistances-display'), line: { parent: line.parentElement.id, hidden: line.hidden, border: getComputedStyle(line).borderTopWidth, shown: line.getBoundingClientRect().height > 0 } };
});

const b = await launch();
try {
  for (const phone of [false, true]) {
    const { p, log } = await openPage(b);
    await p.setViewport(phone ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1360, height: 850 });
    await w(500);
    const tag = phone ? '폰' : 'PC';

    await load(p, golden('champion-20'));   // 암시야와 저항이 있다
    if (phone) { await p.evaluate(() => switchTab('weapons')); await w(300); }
    let s = await where(p);
    if (!phone) {
      check(tag + ': 감각과 저항이 같은 묶음에 있다', s.senses.parent === 'sheet-traits' && s.resist.parent === 'sheet-traits', s);
      check(tag + ': 묶음이 오른쪽 상태 상자에 있다', s.line.parent === 'summary-effects', s.line);
      check(tag + ': 감각과 저항이 보이고 감각이 위에 있다', s.senses.shown && s.resist.shown && s.senses.top < s.resist.top, s);
    } else {
      check(tag + ': 감각이 공격 탭의 지각 상자에 보인다', s.senses.parent === 'sheet-perception' && s.senses.panel === 'panel-weapons' && s.senses.shown, s.senses);
      await p.evaluate(() => switchTab('defense')); await w(300); s = await where(p);
      check(tag + ': 저항이 방어 탭에 보인다', s.resist.panel === 'panel-defense' && s.resist.shown, s.resist);
      check(tag + ': 저항이 방어 상자 안에 있고 HP와의 사이에 구분선이 있다', s.line.parent === 'sheet-vitals' && s.line.border === '1px', s.line);
      await p.evaluate(() => switchTab('skills')); await w(300); s = await where(p);
      check(tag + ': 기술 탭에는 감각이 없다', !s.senses.shown, s.senses);
    }
    check(tag + ': 감각과 저항의 글', /암시야/.test(s.senses.text) && /^저항/.test(s.resist.text), [s.senses.text, s.resist.text]);

    await load(p, golden('wizard-05'));     // 감각도 저항도 없다
    if (phone) { await p.evaluate(() => switchTab('defense')); await w(300); }
    s = await where(p);
    check(tag + ': 적을 것이 없으면 줄째 숨는다', s.line.hidden && !s.line.shown, s.line);

    // 지팡이의 충전: 무기 카드에 단추가 나오고 누르면 줄어든다
    const staff = await p.evaluate(async () => {
      _equipQuiet = true; modalSelected = PF2eEquip.toLegacy(PF2eData.ref('equipment', 'staff-of-fire')); _equipGiveMode = null; equipBrowseGive(); _equipQuiet = false;
      renderWeapons(); switchTab('weapons'); await new Promise(r => setTimeout(r, 300));
      const btn = () => document.querySelector('#panel-weapons .weapon-card .use-btn');
      const before = btn() && btn().textContent.trim(), shown = !!btn() && btn().getBoundingClientRect().height > 0;
      if (btn()) btn().click();
      return { before, shown, after: btn() && btn().textContent.trim() };
    });
    check(tag + ': 지팡이 카드에 충전 단추가 보인다', staff.shown && /^충전 \d+\/\d+$/.test(staff.before || ''), staff);
    check(tag + ': 누르면 충전이 하나 줄어든다', staff.before && staff.after && Number(staff.after.match(/\d+/)[0]) === Number(staff.before.match(/\d+/)[0]) - 1, staff);

    const errs = log.filter(x => /^PAGEERR/.test(x));
    check(tag + ': 페이지 오류 없음', !errs.length, errs.slice(0, 3));
    await p.close();
  }
} finally { await Promise.race([b.close(), w(4000)]); }
console.log(`\n맞음 ${ok}  틀림 ${bad}`);
process.exit(bad ? 1 : 0);
