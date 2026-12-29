// 룬 검사 — 무기, 갑옷, 방패 아래의 줄에서 룬을 더하고 바꾸고 뺀다. 소지품과 섞이지 않는지, 수치가 따라오는지 본다. SHOTS=폴더
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict';
const b = await launch();
const go = async width => { const { p } = await openPage(b), errs = [], mobile = width < 901; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('알림: ' + d.message()); d.dismiss(); });
  await p.setViewport({ width, height: 820, isMobile: mobile, hasTouch: mobile });
  await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 });
  const wait = ms => new Promise(r => setTimeout(r, ms)), ev = (f, ...a) => p.evaluate(f, ...a), shot = n => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/r${width}-${n}.png` });
  const rows = sel => ev(sel => [...document.querySelectorAll(sel + ' .sub-r')].map(r => r.innerText.replace(/\s+/g, ' ').trim()), sel);
  const press = async (sel, name) => { await ev((sel, name) => [...document.querySelectorAll(sel + ' .sub-r')].find(r => r.innerText.includes(name)).click(), sel, name); await wait(250); };
  const ids = () => ev(() => [...document.querySelectorAll('#modal-options .opt-row')].map(r => r.dataset.gear));
  const pick = async id => { await ev(id => document.querySelector(`#modal-options [data-gear="${id}"]`).click(), id); await wait(80); };
  const ok = async () => { await ev(m => document.querySelector(m ? '#modal-overlay .modal-footer .gear-action' : '#modal-detail .btn-give').click(), mobile); await wait(150); assert.ok(await ev(() => document.getElementById('modal-overlay').classList.contains('hidden')), '창이 닫힘'); };
  const drop = async () => { await ev(() => document.querySelector('#modal-overlay .ps-clear').click()); await wait(150); };
  const W = '#weapons-list .weapon-card:first-child', dmg = () => ev(() => [calcWeaponHit(state.weapons[0]), calcWeaponDamage(state.weapons[0]).str]);
  await ev(() => { try { selectMode('player'); } catch (e) {} const g = s => { modalSelected = PF2eEquip.toLegacy(PF2eData.ref('equipment', s)); equipBrowseGive(); }; g('longsword'); g('dagger');
    for (const [s, m] of [['leather-armor', 'wear-armor'], ['steel-shield', 'equip-shield'], ['chain-mail', null]]) { _equipGiveMode = m; g(s); } recalcAll(); switchTab('weapons'); });
  assert.ok(!(await ev(() => [...document.querySelectorAll('.weapon-card button, .defense-card button')].some(b => b.textContent.trim() === '룬'))), '룬 단추가 남음');
  // 더하기: 위력 없이 속성 룬도 된다
  const [hit0] = await dmg(); assert.deepEqual(await rows(W), ['룬 추가']);
  await press(W, '룬 추가'); await shot('고르기'); let list = await ids(); assert.ok(list.includes('frost') && !list.includes('resilient') && !list.includes('shield-boss'), list); assert.equal(await ev(() => !!document.querySelector('.ps-clear')), false);
  await pick('frost'); assert.match(await ev(() => document.getElementById('modal-overlay').innerText), /냉기 피해/); await shot('고름'); await ok();
  assert.match((await dmg())[1], /1d6 냉기/);
  await press(W, '룬 추가'); assert.ok(!(await ids()).includes('frost'), '새긴 룬은 목록에서 빠진다'); await pick('weapon-potency-1'); await ok(); await press(W, '룬 추가'); await pick('striking'); await ok();
  let r = await rows(W); assert.match(r[0], /위력/); assert.match(r[1], /강타/); assert.match(r[2], /서리/); assert.equal(r.length, 4); let d = await dmg(); assert.equal(d[0], hit0 + 1); assert.match(d[1], /^2d8/);
  // 바꾸기: 누르면 지금 룬이 골라진 채 설명과 함께 열린다
  await press(W, '강타'); assert.equal(await ev(() => document.querySelector('#modal-options .opt-row.selected')?.dataset.gear), 'striking'); await shot('바꾸기'); await pick('striking-greater'); await ok(); assert.match((await dmg())[1], /^3d8/);
  // 추가로 같은 종류를 고르면 겹치지 않고 바뀐다
  await press(W, '룬 추가'); await pick('weapon-potency-2'); await ok(); assert.equal((await rows(W)).filter(x => /위력/.test(x)).length, 1); assert.equal((await dmg())[0], hit0 + 2);
  // 서리를 바꾸면서 이미 있는 종류를 고르면 하나로 합친다
  await press(W, '서리'); await pick('weapon-potency-3'); await ok(); r = await rows(W); assert.equal(r.length, 3, r); assert.equal((await dmg())[0], hit0 + 3); await shot('카드');
  // 빼기: 소지품으로 가지 않는다
  await press(W, '강타'); await drop(); assert.match((await dmg())[1], /^1d8/); assert.equal(await ev(() => state.equip.filter(e => e._isRune && e._attachedTo == null).length), 0);
  await press(W, '룬 추가'); await ev(() => closeModal()); assert.equal((await rows(W)).length, 2, '취소하면 그대로');
  // 갑옷: 입은 갑옷에만 수치가 붙고, 갈아입어도 룬은 제 갑옷에 남는다
  const ac = () => ev(() => { recalcAll(); return PFBridge.stat('ac').value; }), A = '#armor-card'; await ev(() => switchTab('defense')); const ac0 = await ac();
  await press(A, '룬 추가'); await pick('armor-potency-2'); await ok(); assert.equal(await ac(), ac0 + 2);
  await press('#spare-defense', '룬 추가'); await pick('armor-potency-1'); await ok(); assert.equal(await ac(), ac0 + 2, '여벌 룬은 셈에 안 들어간다'); await shot('방어');
  await ev(() => wearSpareArmor(state.equip.findIndex(e => e._data?.id === 'chain-mail'))); assert.equal(await ev(() => state.armorPotency), 1); assert.match((await rows(A))[0], /\+1/);
  await ev(() => wearSpareArmor(state.equip.findIndex(e => e._data?.id === 'leather-armor'))); assert.equal(await ac(), ac0 + 2);
  // 방어 탭 위쪽 단추: 폰에서도 입은 것을 바꾸지 않고 여벌로 더한다
  for (const [t, slug, kind] of [['여벌 갑옷 추가', 'hide-armor', 'armor'], ['여벌 방패 추가', 'wooden-shield', 'shield']]) {
    const worn = await ev(k => state.equip.find(e => e._type === k && e._equipped)._data.id, kind);
    assert.ok(await ev(t => { const x = [...document.querySelectorAll('#panel-defense .wtop-btn')].find(e => e.offsetWidth && e.innerText.trim() === t); x?.click(); return !!x; }, t), t + ' 단추 없음'); await wait(250);
    await ev(() => document.querySelector('#gear-cat-tabs [data-cat=all]').click()); await pick(slug); await ev(() => equipBrowseGive()); await wait(100);
    assert.equal(await ev(k => state.equip.find(e => e._type === k && e._equipped)._data.id, kind), worn); assert.ok(await ev(s => state.equip.some(e => e._data?.id === s && !e._equipped), slug), slug);
  }
  assert.ok(await ev(() => /여벌 갑옷과 방패/.test(document.getElementById('spare-defense').innerText))); await ev(() => document.getElementById('spare-defense').scrollIntoView({ block: 'end' })); await shot('여벌');
  // 방패
  await press('#shield-card', '룬 추가'); assert.ok((await ids()).every(i => /shield|reinforcing/.test(i))); const sh = () => ev(() => ['hard', 'hp', 'hp-cur'].map(k => +document.getElementById('shield-' + k).value)); assert.deepEqual(await sh(), [5, 20, 20]); await pick('reinforcing-rune-minor'); await ok(); assert.equal((await rows('#shield-card')).length, 2);
  assert.deepEqual(await sh(), [8, 64, 64], '강화 룬이 경도와 HP에 들어간다'); assert.match(await ev(() => document.getElementById('shield-card').innerText.replace(/\s+/g, ' ')), /경도 8 HP 64 \(파손 한계 32\)/);
  await ev(() => { document.getElementById('shield-hp-cur').value = 50; }); await press('#shield-card', '방패 강화'); await drop(); assert.deepEqual(await sh(), [5, 20, 20], '빼면 처음으로');
  // 상한 방패는 다른 방패를 들었다가 다시 들어도 상한 그대로이고, 새 방패는 룬까지 셈한 HP 로 든다
  const hold = id => ev(id => equipSpareShield(state.equip.findIndex(e => e._data?.id === id)), id);
  await ev(() => { document.getElementById('shield-hp-cur').value = 7; engraveRune(state.equip.findIndex(e => e._data?.id === 'wooden-shield'), getRuneCatalog().find(r => r.id === 'reinforcing-rune-minor')); });
  await hold('wooden-shield'); const wood = await sh(); assert.ok(wood[1] > 12 && wood[2] === wood[1], String(wood)); await hold('steel-shield'); assert.deepEqual(await sh(), [5, 20, 7]); await ev(() => { document.getElementById('shield-hp-cur').value = 20; });
  // 같은 룬의 다른 등급을 새기면 겹치지 않고 바뀐다
  await ev(() => { const c = getRuneCatalog(), at = () => state.equip.findIndex(e => e._data?.id === 'dagger'); for (const id of ['flaming', 'flaming-greater']) engraveRune(at(), c.find(r => r.id === id)); });
  assert.deepEqual(await ev(() => _getAttachedRunes(state.equip.findIndex(e => e._data?.id === 'dagger')).map(r => r._data.id)), ['flaming-greater']);
  await ev(() => { for (const id of ['dagger', 'wooden-shield']) { const at = state.equip.findIndex(e => e._data?.id === id); engraveRune(at, null, _getAttachedRuneIndices(at)[0]); } });
  // 수치만 있는 옛 갑옷: 줄로 보이고, 눌러서 바꾸거나 뺄 수 있다
  await ev(() => { state.equip = state.equip.filter(e => !(e._isRune && state.equip[e._attachedTo]?._equipped && state.equip[e._attachedTo]._type === 'armor')); state.armorPotency = 1; state.armorResilient = 1; renderArmorCard(); });
  assert.equal((await rows(A)).length, 3); await press(A, '위력'); await drop(); assert.equal(await ev(() => state.armorPotency), 0); assert.equal(await ev(() => state.armorResilient), 1); r = await rows(A); assert.equal(r.length, 2, r);
  // 무기를 지우면 룬도 없어지고 다른 물건의 룬은 그대로
  await ev(() => removeWeapon(0)); const left = await ev(() => state.equip.filter(e => e._isRune).map(e => [e.name, state.equip[e._attachedTo]?._type])); assert.ok(left.length && left.every(x => ['armor', 'shield'].includes(x[1])), JSON.stringify(left)); assert.ok(!left.some(x => /무기/.test(x[0])));
  await ev(() => switchTab('equip')); assert.ok(!/룬/.test(await ev(() => document.getElementById('equip-list').innerText)), '소지품에 룬이 보임');
  // 핸드랩의 룬은 비무장 공격에 붙는다
  const nat = () => ev(() => { recalcAll(); const w = _naturalStrikeObj(PFBridge.naturalStrikes()[0].slug); return [PFBridge.strikeFor(w).mod, calcWeaponDamage(w).str]; }), f0 = await nat();
  await ev(() => { modalSelected = PF2eEquip.toLegacy(PF2eData.ref('equipment', 'handwraps-of-mighty-blows')); equipBrowseGive(); const i = state.equip.findIndex(e => e._data?.id === 'handwraps-of-mighty-blows'); ['weapon-potency-2', 'striking', 'flaming'].forEach(id => engraveRune(state.equip.findIndex(e => e._data?.id === 'handwraps-of-mighty-blows'), getRuneCatalog().find(r => r.id === id))); });
  const f1 = await nat(); assert.equal(f1[0], f0[0] + 2); assert.match(f1[1], /^2d4.*1d6 화염/); await ev(() => { removeWeapon(state.weapons.findIndex(w => w._dbData?.id === 'handwraps-of-mighty-blows')); }); assert.deepEqual(await nat(), f0);
  // 완성품에 새겨진 룬: 줄로 보이고 누르면 설명만 열린다. 더 높은 룬을 새기면 그 줄이 대신한다
  const built = await ev(() => { switchTab('weapons'); const n = state.equip.length; modalSelected = PF2eEquip.toLegacy(PF2eData.ref('equipment', 'storm-flash')); equipBrowseGive(); return n; }), B = `#weapons-list .weapon-card:has([onclick*="'e${built}'"])`;
  const b0 = await rows(B); assert.ok(b0.length === 4 && /위력/.test(b0[0]) && /강타/.test(b0[1]) && /룬 추가/.test(b0[3]), JSON.stringify(b0));
  await press(B, '강타'); assert.match(await ev(() => document.getElementById('modal-overlay').innerText), /강타/); assert.equal(await ev(() => !!document.querySelector('.ps-clear')), false); await ev(() => closeModal());
  const bh = await ev(i => calcWeaponHit(state.weapons.find(w => w._fromEquip === i)), built); await press(B, '룬 추가'); await pick('weapon-potency-3'); await ok(); const b1 = await rows(B); assert.equal(b1.filter(x => /위력/.test(x)).length, 1); assert.match(b1.find(x => /위력/.test(x)), /\+3/); assert.ok(await ev(i => calcWeaponHit(state.weapons.find(w => w._fromEquip === i)), built) > bh); await ev(i => removeWeapon(state.weapons.findIndex(w => w._fromEquip === i)), built);
  // 수납함 안의 무기도 더하고 바꾸고 해제한다
  await ev(() => { state.containers = [{ name: '배낭', items: [{ name: '롱소드', _type: 'weapon', qty: 1, bulk: 1, _data: PF2eEquip.toLegacy(PF2eData.ref('equipment', 'longsword')) }] }]; switchTab('equip'); renderContainers(); });
  const BG = '#panel-equip', inBag = () => ev(() => (state.containers[0].items[0]._runes || []).map(r => r._data.id));
  await press(BG, '룬 추가'); await pick('flaming'); await ok(); await press(BG, '룬 추가'); assert.ok(!(await ids()).includes('flaming')); await pick('flaming-greater'); await ok(); assert.deepEqual(await inBag(), ['flaming-greater']);
  await press(BG, '룬 추가'); await pick('striking'); await ok(); await press(BG, '강타'); assert.equal(await ev(() => document.querySelector('#modal-overlay .ps-clear').innerText.trim()), '해제'); await shot('수납함'); await drop(); assert.deepEqual(await inBag(), ['flaming-greater']);
  await press(BG, '화염'); await pick('frost'); await ok(); assert.deepEqual(await inBag(), ['frost']); await press(BG, '서리'); await drop(); assert.deepEqual(await inBag(), []);
  // 룬 창을 쓴 뒤에도 장비 추가 창은 그대로
  await ev(() => openEquipBrowse()); await wait(200); assert.ok((await ids()).length > 500); assert.ok(await ev(() => !!document.querySelector('#gear-cat-tabs [data-cat=magic]'))); await ev(() => closeModal());
  assert.deepEqual(errs, []); console.log(width, '룬 추가, 바꾸기, 빼기 통과'); await p.close(); };
await Promise.all([1280, 390].map(go)); await b.close(); process.exit();
