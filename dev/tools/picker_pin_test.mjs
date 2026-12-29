// 하나만 고르는 창: 이미 고른 것이 맨 위에 있고(정렬, 검색에도), 누르는 동안 줄이 움직이지 않고, 줄 모양이 모두 같은가.
//   node tools/picker_pin_test.mjs [너비] ; SHOTS=폴더
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict';
const width = +(process.argv[2] || 1280), mobile = width <= 900, SH = process.env.SHOTS, b = await launch(); let bad = 0;
const OPEN = {
  class: () => openModal('class'), ancestry: () => openModal('ancestry'), heritage: () => openModal('heritage'), background: () => openModal('background'), skillFeat: () => growthPickFeat(2, 'skillFeat', 'skill'),
  deity: () => openDeityPicker(), doctrine: () => openDoctrinePicker(), font: () => openDivineFontPicker(), sanct: () => openSanctPicker(),
  school: () => { closeModal(); pickClass('wizard'); openDoctrinePicker(); }, bloodline: () => { pickClass('sorcerer'); openDoctrinePicker(); }, exemplar: () => { state.selectedSubclass = SUBCLASS_DB.find(s => s.id === 'bloodline-draconic'); state.bloodlineExemplar = BLOODLINE_DB['bloodline-draconic'].exemplars[2].name_en; openBloodlineExemplarPicker('bloodline-draconic'); },
};
const FOLLOW = ['ancestry_pick', 'weapon_pick', 'spell_cantrip', 'spell_rank', 'feat_pick', 'muse_pick'];
try {
  const { p, log } = await openPage(b); await p.setViewport({ width, height: mobile ? 780 : 860, isMobile: mobile, hasTouch: mobile });
  await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 }); const wait = ms => new Promise(r => setTimeout(r, ms));
  await p.evaluate(() => { try { selectMode('player'); } catch (e) {} localStorage.removeItem('pf-picker-sort');
    window.pickClass = id => { state.selectedClass = PF2eClass.getClassLegacy(id); applyClassDefaults(state.selectedClass); const L = SUBCLASS_DB.filter(s => s.class_id === id); state.selectedSubclass = L[Math.min(3, L.length - 1)]; };
    pickClass('cleric'); document.getElementById('f-level').value = 2; onLevelChange(); const A = PF2eAnc.ancestryList(), B = PF2eBg.backgroundList(); state.selectedAncestry = A.find(a => a.id === 'human'); state.selectedHeritage = PF2eAnc.heritageList().filter(h => h.ancestry === 'human').pop(); state.selectedBackground = B[40];
    const D = _allDeities().filter(d => (d.sanctification || []).length > 1); state.deity = D[D.length >> 1].id; state.divineFont = 'harm'; state.sanctification = 'unholy';
    const f = _allFeats().filter(f => f.category === 'skill' && f.feat_level === 1)[20]; state.growth[2] = { skillFeat: f.name_ko + ' (' + f.name_en + ')' }; });
  const see = () => p.evaluate(() => { const O = document.getElementById('modal-options'), vis = e => e.getClientRects().length > 0, kids = [...O.children].filter(vis), rows = kids.filter(e => e.classList.contains('opt-row')), r = rows[0], c = getComputedStyle(r), n = r.querySelector('.opt-row-name'), i = r.querySelector('.opt-row-icon');
    return { heads: kids.filter(e => e.classList.contains('opt-section-header')).map(e => e.textContent), first: kids[0].className, names: rows.map(e => e.querySelector('.opt-row-name').textContent.trim()), sel: rows.findIndex(e => e.matches('.selected,.expanded')), top: O.scrollTop, count: +(document.querySelector('.pt-count') || {}).textContent.replace(/\D/g, ''), icons: rows.filter(e => { const x = e.querySelector('.opt-row-icon'); return !x || x.offsetWidth !== 28 || !x.children.length; }).length, art: rows.filter(e => e.querySelector('.opt-row-icon img')).length,
      style: [c.padding.replace(/ /g, '_'), c.borderBottomWidth, getComputedStyle(n).fontSize, i && i.offsetWidth, r.querySelectorAll('.choice-en,.choice-cur').length].join(' '), over: rows.some(e => e.scrollWidth > e.clientWidth + 1) }; });
  const styles = {};
  // 서브클래스마다 그림이 있고, 그림 파일도 있다
  const miss = await p.evaluate(async () => { const out = []; await Promise.all(SUBCLASS_DB.map(async s => { const i = subclassIcon(s), rel = i && iconRelPath(...i); if (!rel) return out.push(s.id + ' 그림 없음'); if (!(await fetch('data/icons/' + rel, { method: 'HEAD' })).ok) out.push('FILE ' + rel); })); return [SUBCLASS_DB.length, ...new Set(out)]; }); console.log('  서브클래스', miss.shift(), '개'); if (miss.length) { bad++; console.log('실패 그림', miss.join('\n')); }
  for (const [k, fn] of Object.entries(OPEN)) try {
    await p.evaluate('closeModal();(' + fn + ')()'); await wait(300); const a = await see(); if (SH) await p.screenshot({ path: `${SH}/${width}-pin-${k}.png` });
    assert.equal(a.heads[0], '현재 선택'); assert.match(a.first, /opt-section-header/); assert.equal(a.sel, 0, '첫 줄이 골라 둔 것이 아님'); assert.equal(a.count, a.names.length, '개수'); assert.equal(new Set(a.names).size >= a.names.length - 1, true, '겹친 줄'); assert.equal(a.icons, 0, '아이콘 칸'); assert.ok(!a.over, '넘침'); assert.ok(a.top < 5, '스크롤'); styles[k] = a.style;
    // 열자마자 고른 상태: 설명이 보이고 확인을 누를 수 있다
    const open = await p.evaluate(m => { const d = m ? document.querySelector('#modal-options .opt-row-detail.open') : document.getElementById('modal-detail'), a = document.querySelector('#modal-overlay .picker-apply'); return [!!d && d.innerText.trim().length > 3 && (!m || d.previousElementSibling === document.querySelector('#modal-options .opt-row')), !a || !a.disabled]; }, mobile); assert.deepEqual(open, [true, true], '열었을 때 고른 상태가 아님');
    // 다른 줄을 눌러 봐도 순서는 그대로
    await p.evaluate(() => [...document.querySelectorAll('#modal-options .opt-row')].filter(e => e.getClientRects().length)[1].click()); await wait(60); assert.deepEqual((await see()).names, a.names, '누르니 순서가 바뀜');
    // 정렬을 뒤집어도 맨 위, 안 맞는 검색이면 사라진다
    await p.evaluate(() => document.querySelector('.pt-sort').click()); for (let i = 0; i < 2; i++) { await p.evaluate(() => [...document.querySelectorAll('.pt-panel .pt-chip')].find(c => /^이름/.test(c.textContent)).click()); const s = await see(); assert.equal(s.names[0], a.names[0], '정렬'); assert.equal(s.heads[0], '현재 선택'); }
    const q = t => p.evaluate(t => { const s = document.getElementById('modal-search'); s.value = t; s.dispatchEvent(new Event('input')); return [...document.querySelectorAll('#modal-options .opt-section-header')].filter(e => e.getClientRects().length).map(e => e.textContent); }, t);
    assert.deepEqual(await q('없는말없는말'), []); assert.equal((await q(a.names[0].replace(/[^가-힣 :]/g, '').trim()))[0], '현재 선택'); await p.evaluate(() => localStorage.removeItem('pf-picker-sort'));
    console.log('  ok ', width, k, a.names[0], a.names.length + '개, 그림', a.art);
  } catch (e) { bad++; console.log('실패', width, k, e.message.slice(0, 260)); }
  for (const type of FOLLOW) try {
    await p.evaluate(type => { closeModal(); const i = state.feats.general.push({ name: '선택 검사', level: 1 }) - 1; openFeatChoiceModal('general', i, { type, label: '추가 선택', pickCategory: 'general', pickMaxLevel: 1, rank: 1 }); }, type); await wait(200); let a = await see();
    assert.equal(a.count, a.names.length); assert.equal(a.icons, 0, '아이콘 칸'); assert.deepEqual(a.heads, []); styles[type] = a.style;
    await p.evaluate(() => document.querySelectorAll('#modal-options .opt-row')[2].click()); await wait(80); const text = await p.evaluate(m => { const d = m ? document.querySelector('#modal-options .opt-row-detail.open') : document.getElementById('modal-detail'); return d && (!m || d.previousElementSibling.matches('.selected,.expanded')) ? d.innerText.length : 0; }, mobile); assert.ok(text > 20, '상세 ' + text); if (SH) await p.screenshot({ path: `${SH}/${width}-pin-${type}.png` });
    await p.evaluate(() => document.querySelector('#modal-overlay .picker-apply').click()); await wait(150); assert.ok(await p.evaluate(() => state.feats.general.some(f => f.name === '선택 검사' && f.choice)), '저장'); await p.evaluate(() => { closeModal(); state.feats.general = state.feats.general.filter(f => f.name !== '선택 검사' && f._grantedBy !== '선택 검사'); });
    console.log('  ok ', width, type, a.names.length + '개, 그림', a.art);
  } catch (e) { bad++; console.log('실패', width, type, e.message.slice(0, 260)); }
  const kinds = new Set(Object.values(styles)); if (kinds.size !== 1) { bad++; console.log('실패 줄 모양', styles); } else console.log('  줄 모양 모두 같음', [...kinds][0]);
  const err = log.filter(x => /PAGEERR/.test(x)); if (err.length) { bad++; console.log(err.slice(0, 5)); }
} catch (e) { bad++; console.log('멈춤', e.stack.slice(0, 500)); } finally { await Promise.race([b.close(), new Promise(r => setTimeout(r, 5000))]); b.process()?.kill('SIGKILL'); }
process.exit(bad ? 1 : 0);
