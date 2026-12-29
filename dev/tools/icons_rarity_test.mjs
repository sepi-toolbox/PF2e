// 주문과 재주의 그림, 희귀도 이름 색, 장비와 같은 제조법 줄.  node tools/icons_rarity_test.mjs [너비] ; SHOTS=폴더
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const width = +(process.argv[2] || 1280), mobile = width <= 900, SH = process.env.SHOTS; if (SH) fs.mkdirSync(SH, { recursive: true });
const b = await launch();
try {
  const { p, log } = await openPage(b); await p.setViewport({ width, height: 860, isMobile: mobile, hasTouch: mobile });
  await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete && _ICON_MAP && _FEAT_ICONS, { timeout: 60000 });
  const wait = ms => new Promise(r => setTimeout(r, ms)), shot = async n => { await wait(500); if (SH) await p.screenshot({ path: `${SH}/${width}-${n}.png` }); };
  const pick = await p.evaluate(() => {
    try { selectMode('player'); } catch (e) {} localStorage.removeItem('pf-picker-sort');
    const by = (cat, r, f = () => true) => PF2eData.all(cat).find(d => d.system.traits && d.system.traits.rarity === r && f(d));
    const c = PF2eClass.getClassLegacy('sorcerer'); state.selectedClass = c; applyClassDefaults(c); state.selectedSubclass = SUBCLASS_DB.find(s => s.class_id === 'sorcerer'); document.getElementById('f-level').value = '5'; applyClassFeatures(c);
    { const d = by('ancestries', 'uncommon'); state.selectedAncestry = (typeof ANCESTRIES !== 'undefined' && ANCESTRIES.find(a => a.id === d.system.slug)) || { ...PF2eAnc.getAncestryLegacy(d.system.slug) }; }
    const sp = by('spells', 'uncommon', d => d.system.level.value === 1 && !(d.system.traits.value || []).includes('focus') && !d.system.ritual), w = by('equipment', 'uncommon', d => d.type === 'weapon'), g = by('equipment', 'rare', d => d.type === 'equipment'), a = by('equipment', 'uncommon', d => d.type === 'consumable');
    state.spells.known = state.spells.known || []; 
    for (const d of [w, g, a]) { modalType = 'formula-pick'; const n = PF2eEquip.toLegacy(d); recordFormula(n.name_ko); }
    const L = PF2eEquip.toLegacy(g); state.equip.push({ name: L.name_ko, bulk: L.bulk, qty: 1, _data: L }); const W = PF2eEquip.toLegacy(w); addWeapon({ name: W.name_ko, _data: W, _dbData: W });
    state.feats.skill = [{ name: 'x', level: 2, slug: 'intimidating-glare', id: 'intimidating-glare' }]; state.feats.skill[0].name = getFeat('intimidating-glare').name_ko;
    recalcAll(); renderGrowthPlan(); renderSpells(); renderEquip(); renderFormulas(); renderWeapons();
    return { sp: sp && sp.name_ko, w: W.name_ko, g: L.name_ko };
  });
  await shot('build');
  assert.ok(await p.evaluate(() => /rar-/.test(document.querySelector('#sidebar .growth-slot-value')?.className || '') || !rarClass('ancestry', state.selectedAncestry)), '빌더 이름 색');
  await p.evaluate(() => switchTab('equip')); await shot('equip');
  const rows = await p.evaluate(() => [...document.querySelectorAll('#formula-list .equip-card')].map(r => ({ img: !!r.querySelector('img'), lv: r.querySelector('.equip-tag').textContent, cls: r.querySelector('.equip-card-name').className, h: r.offsetHeight, gear: document.querySelector('#equip-list .equip-card').offsetHeight })));
  console.log(rows); assert.equal(rows.length, 3); assert.ok(rows.every(r => r.img && /rar-/.test(r.cls)));
  await p.evaluate(() => document.querySelector('#formula-list .equip-card-main').click()); assert.ok(await p.$('#formula-list .equip-inline-detail')); await shot('recipe-open');
  await p.evaluate(() => addFormula()); await p.waitForSelector('#modal-options .opt-row'); await p.evaluate(() => document.querySelectorAll('#modal-options .opt-row')[3].click()); await shot('recipe-pick');
  await p.evaluate(m => document.querySelector(m ? '.gear-action' : '#modal-detail .btn-give').click(), mobile); assert.equal(await p.evaluate(() => state.formulas.length), 4);
  assert.equal(await p.evaluate(() => state.equip.length), 1, '제조법을 적었는데 물건이 생김');
  await p.evaluate(() => switchTab('weapons')); await shot('weapons'); await p.evaluate(() => switchTab('feats')); await shot('feats');
  assert.ok(await p.evaluate(() => [...document.querySelectorAll('#panel-feats .feat-card-header .item-icon')].some(i => i.offsetWidth > 10)), '재주 탭 그림');
  await p.evaluate(() => { switchTab('spells'); document.querySelector('#panel-spells .ps-pick').click(); }); await p.waitForSelector('.ps-choice'); await shot('spell-pick');
  assert.ok(await p.evaluate(() => [...document.querySelectorAll('.ps-choice')].every(r => r.querySelector('img')))); 
  await p.evaluate(() => { document.querySelector('.ps-option').click(); document.querySelector('#modal-overlay .btn-confirm').click(); }); await shot('spells');
  assert.ok(await p.evaluate(() => !!document.querySelector('#panel-spells .ps-name img')));
  await p.evaluate(() => growthPickFeat(2, 'classFeat', 'class')); await shot('feat-pick'); await p.evaluate(() => { closeModal(); growthPickFeat(2, 'skillFeat', 'skill'); }); await shot('skill-pick');
  console.log(await p.evaluate(() => { const c = {}; for (const f of _allFeats()) { const r = iconRelPath('feat', f); c[r === _FEAT_BOOK ? '책' : '제 그림'] = (c[r === _FEAT_BOOK ? '책' : '제 그림'] || 0) + 1; } return c; }));
  await p.evaluate(() => { closeModal(); openModal('ancestry'); }); await shot('ancestry');
  const bad = log.filter ? log.filter(x => /pageerror|TypeError|ReferenceError/.test(String(x))) : []; assert.deepEqual(bad, []);
  console.log(width, '통과', pick);
} finally { await b.close(); }
