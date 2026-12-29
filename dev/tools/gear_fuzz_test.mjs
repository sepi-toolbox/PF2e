// 장비 무작위 검사: 받기, 새기기, 바꾸기, 가방에 넣고 꺼내기, 갈아입기, 지우기, 저장했다 다시 열기를 섞어 한다.
// 매번 물건이 사라지거나 늘지 않는지, 룬이 제 물건에 붙어 있는지, 무기 카드와 수치가 맞는지 본다. SEED, STEPS, PAGES 로 조절.
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict';
const b = await launch(), SEED = +(process.env.SEED || 1), STEPS = +(process.env.STEPS || 150), PAGES = +(process.env.PAGES || 3);
const go = async seed => { const { p } = await openPage(b), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 });
  const bad = await p.evaluate(async (seed, STEPS) => {
    try { selectMode('player'); } catch (e) {} await new Promise(r => setTimeout(r, 400));
    let s = seed * 7919 + 13; const rnd = n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 2147483648 * n); }, any = a => a[rnd(a.length)];
    const GEAR = ['longsword', 'dagger', 'smoking-sword', 'greatsword', 'leather-armor', 'chain-mail', 'breastplate', 'steel-shield', 'wooden-shield', 'sturdy-shield-minor', 'handwraps-of-mighty-blows'], cat = getRuneCatalog();
    const own = () => { const m = []; const add = (e, rs) => m.push(e._data.id + '[' + rs.map(r => r._data?.id).sort().join() + ']'); state.equip.forEach((e, i) => { if (e._isRune) return; add(e, _getAttachedRunes(i)); }); (state.containers || []).forEach(c => c.items.forEach(e => add(e, e._runes || []))); return m.sort(); };
    const kinds = t => state.equip.map((e, i) => e._type === t ? i : -1).filter(i => i >= 0), log = [], bad = [];
    state.equip = []; state.weapons = []; state.containers = [{ name: '가', items: [] }, { name: '나', items: [] }]; _equipQuiet = true;
    let want = own();
    const reload = () => { const j = JSON.parse(JSON.stringify(collectData())); _resetSheetForSwitch(); loadData(j); };
    for (let n = 0; n < STEPS && bad.length < 3; n++) {
      const mains = [...kinds('weapon'), ...kinds('armor'), ...kinds('shield')], op = rnd(12); let say = '';
      const bag = rnd(2), items = state.containers[bag]?.items || [];
      if (op < 2 || !mains.length) { const id = any(GEAR), item = PF2eEquip.toLegacy(PF2eData.ref('equipment', id)), k = item._type || ''; _equipGiveMode = any([null, /armor|mail|plate/.test(id) ? 'wear-armor' : /shield/.test(id) ? 'equip-shield' : null]); say = '받기 ' + id + ' ' + _equipGiveMode; modalSelected = item; equipBrowseGive(); want.push(id + '[]'); want.sort(); }
      else if (op < 5) { const i = any(mains), e = state.equip[i], rs = cat.filter(r => r.attachTo === e._type), r = any(rs), had = _getAttachedRunes(i); say = '새기기 ' + e._data.id + ' ' + r.id; if (had.some(x => x._data.id === r.id)) continue; engraveRune(i, r); want = own(); }
      else if (op < 6) { const rs = state.equip.map((e, i) => e._isRune ? i : -1).filter(i => i >= 0); if (!rs.length) continue; const i = any(rs); say = '룬 빼기 ' + state.equip[i].name; engraveRune(state.equip[i]._attachedTo, null, i); want = own(); }
      else if (op < 8) { const i = any(mains); say = '가방에 ' + state.equip[i]._data.id; moveToContainer(i, bag); }
      else if (op < 10) { if (!items.length) continue; const j = rnd(items.length), t = any(['main', 'main', String(1 - bag)]); say = '꺼내기 ' + items[j]._data.id + ' → ' + t; moveFromContainer(bag, j, t); }
      else if (op < 11) { const i = any(mains), e = state.equip[i], x = e._data.id + '[' + _getAttachedRunes(i).map(r => r._data?.id).sort().join() + ']'; if (rnd(2)) { say = '입기 ' + x; if (e._type === 'armor') wearSpareArmor(i); else if (e._type === 'shield') equipSpareShield(i); else changeHoldMode(i, any(['one', 'two', 'stowed'])); } else { say = '지우기 ' + x; const w = state.weapons.findIndex(w => w._fromEquip === i); if (e._type === 'weapon' && w >= 0) removeWeapon(w); else removeEquip(i); want.splice(want.indexOf(x), 1); } }
      else if (rnd(2)) { const i = state.equip.findIndex(e => e._type === 'shield' && e._equipped); if (i < 0) continue; const mx = +document.getElementById('shield-hp').value, c = rnd(mx + 1); say = '방패 HP ' + c; document.getElementById('shield-hp-cur').value = c; }
      else { say = '다시 열기'; reload(); await new Promise(r => setTimeout(r, 30)); }
      log.push(say); const fail = m => bad.push([n, m, log.slice(-6).join(' / ')]);
      const now = own(); if (JSON.stringify(now) !== JSON.stringify(want)) { fail('물건이 다름: 없어짐 ' + want.filter(x => !now.includes(x)) + ' 생김 ' + now.filter(x => !want.includes(x)) + ` (${want.length}→${now.length})`); want = now; }
      state.equip.forEach((e, i) => { if (e._isRune && (!state.equip[e._attachedTo] || state.equip[e._attachedTo]._type !== e._runeData.attachTo)) fail('떨어진 룬 ' + e.name); if (e._type === 'weapon' && state.weapons.filter(w => w._fromEquip === i).length !== 1) fail('무기 카드 ' + state.weapons.filter(w => w._fromEquip === i).length + '장: ' + e._data.id); });
      state.weapons.forEach(w => { const e = state.equip[w._fromEquip]; if (!e || !['weapon', 'shield'].includes(e._type)) fail('주인 없는 무기 카드 ' + w.name); const pot = e && _getAttachedRunes(w._fromEquip).find(r => r._runeData.runeType === 'potency')?._runeData.runeValue || 0; if (e && e._type === 'weapon' && (w._potency || 0) !== pot) fail(`위력 ${w._potency}≠${pot} ` + e._data.id); });
      state.equip.forEach((e, i) => { const f = _getAttachedRunes(i).map(r => r._runeData.runeType === 'property' ? _runeFamily(r._data.id) : r._runeData.runeType); if (new Set(f).size !== f.length) fail('같은 룬이 겹침 ' + f); });
      for (const t of ['armor', 'shield']) if (state.equip.filter(e => e._type === t && e._equipped).length > 1) fail(t + ' 둘을 함께 입음');
      const a = state.equip.findIndex(e => e._type === 'armor' && e._equipped), ap = a < 0 ? 0 : _getAttachedRunes(a).find(r => r._runeData.runeType === 'potency')?._runeData.runeValue || 0; if ((state.armorPotency || 0) !== ap) fail(`갑옷 위력 ${state.armorPotency}≠${ap}`);
      const si = state.equip.findIndex(e => e._type === 'shield' && e._equipped), v = k => +document.getElementById('shield-' + k).value || 0; if (si < 0 ? v('hp') : v('hp') !== PF2eEquip.shieldStats(state.equip[si]._data, _getAttachedRunes(si)).hp || v('hp-cur') > v('hp')) fail('방패 HP ' + v('hp-cur') + '/' + v('hp') + ' ' + (si < 0 ? '들지 않음' : state.equip[si]._data.id));
    }
    return bad;
  }, seed, STEPS);
  await p.close(); assert.deepEqual(errs, []); return bad; };
const all = (await Promise.all(Array.from({ length: PAGES }, (_, i) => go(SEED + i)))).flatMap((x, i) => x.map(y => [SEED + i, ...y]));
all.forEach(x => console.log(x.join(' | '))); await b.close(); assert.equal(all.length, 0); console.log('gear_fuzz_test 통과', PAGES * STEPS, '번'); process.exit(0);
