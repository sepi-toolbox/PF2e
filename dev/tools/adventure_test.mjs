// 모험 아이템: 공개할 책의 '모험'에서 켜면 GM 시트 관리에서만 보이고, 준 것은 플레이어 시트에서 그대로 쓰인다.
// 사용(dev 폴더에서): sh tools/oracle/serve.zsh 뒤  [DUMP=1] node tools/adventure_test.mjs [스크린샷 폴더]
import { assert, launch, sleep, seed, docs as store, charData, openSheet, act, calm, test, finish } from './sheet_sync_lib.mjs';
import fs from 'fs'; import { golden } from './sheet_sync_lib.mjs';
const SHOT = process.argv[2], OWNER = { uid: 'D11melTRb6VFObMbKvkP4t3Flgv2', displayName: 'GM', email: 'g@test' }, DOC = 'data_overrides/books_S1', P = 'users/P1/characters/slot1';
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')), ITEMS = J('data/store/adventure_items.json'), ROWS = J('data/derived/books.json').rows, ADV = ROWS.filter(b => b.g === 'adv'), T = ADV[0].t, N = ITEMS.filter(d => d.system.publication.title === T && !d._cat && !d._known).length;
setTimeout(() => { console.log('시간 초과'); process.exitCode = 1; finish(bs); }, 150000).unref();
const bs = await Promise.all([launch(), launch(), launch()]), shot = (s, n) => SHOT ? s.page.screenshot({ path: `${SHOT}/${n}.png` }) : 0;
const hero = golden('fighter-05'); hero.equip = hero.equip.filter(e => e._type); hero.containers = [];   // 짐을 덜어 소지 한계에 걸리지 않게
 hero.fields.name = '발레로스';
seed(P, { data: JSON.stringify(hero), name: '발레로스', sessionId: 'S1' });
seed('sessions/S1', { gmUid: OWNER.uid, joinCode: 'ABCDEF', name: '시험 세션', players: { P1: { displayName: '플레이어', slotId: 'slot1' } } });
seed(DOC, { open: ROWS.filter(b => b.g !== 'core' && b.g !== 'adv').map(b => b.t), legacy: true });   // 플레이어에게 열 수 있는 것은 다 열어 둔다
const ready = s => s.page.waitForFunction(() => { try { return catalogsReady() && CharSync.isOpen(); } catch (e) { return false; } }, { timeout: 40000 });
const picker = s => act(s, async () => { closeModal(); openEquipBrowse(); await new Promise(r => setTimeout(r, 1500)); const t = document.querySelector('#gear-cat-tabs [data-cat="adventure"]'); const r = { tab: !!t, all: document.querySelectorAll('#modal-options [data-gear^="avernus-"]').length, n: 0 }; if (t) { t.click(); r.n = document.querySelectorAll('#modal-options [data-gear]').length; } return r; });
const give = (s, slug) => act(s, slug => { document.querySelector(`#modal-options [data-gear="${slug}"]`).click(); equipBrowseGive(); }, slug);
try {
  const [PL, GM, BK] = await Promise.all([openSheet(bs[0], { uid: 'P1', displayName: '플레이어', email: 'p@test' }, ''), openSheet(bs[1], OWNER, '?gmsession=S1'), openSheet(bs[2], OWNER, '', { width: 390, height: 844, isMobile: true, hasTouch: true }, 'Books.html?s=S1')]);
  await sleep(1500); if (await PL.page.$('#books-notice button')) { await Promise.all([PL.page.waitForNavigation(), PL.page.click('#books-notice button')]); } await ready(PL); await ready(GM);
  await test('켜기 전에는 마스터에게도 없다', async () => assert.deepEqual(await picker(GM), { tab: false, all: 0, n: 0 }));
  await act(GM, () => closeModal());
  await test('공개할 책: 모험에 한국어 이름으로 있고, 켜도 플레이어에게 알림이 없다', async () => {
    await BK.page.waitForSelector('.bk', { timeout: 10000 }); assert.equal(await BK.page.$$eval('.bk-sec h2', l => l.some(h => /^모험/.test(h.textContent))), true);
    await BK.page.type('#bk-q', '하강'); assert.deepEqual(await BK.page.$$eval('.bk b', l => l.map(e => e.textContent)), [ADV[0].ko]);
    await BK.page.click('.bk input'); await BK.page.click('#bk-save'); await sleep(900); await shot(BK, '1책');
    const d = store.get(DOC).fields; assert.deepEqual(d.adv, [T]); assert.ok(!d.open.includes(T)); assert.match(await BK.page.$eval('#bk-msg', e => e.textContent), /모험 1권$/);
    await GM.page.waitForSelector('#books-notice', { timeout: 6000 }); assert.equal(await PL.page.$('#books-notice'), null);
  });
  await Promise.all([GM.page.waitForNavigation({ timeout: 20000 }), GM.page.click('#books-notice button')]); await ready(GM); await calm([PL, GM]);
  await test('마스터 화면에는 모험 탭과 아이템 전부', async () => { const r = await picker(GM); assert.deepEqual(r, { tab: true, all: N, n: N }); await sleep(400); await shot(GM, '2마스터'); });
  await test('종류별로 나뉜다', async () => { const n = await act(GM, () => [...document.querySelectorAll('#equip-subtabs [data-sub]')].map(b => { b.click(); return b.dataset.sub + document.querySelectorAll('#modal-options [data-gear]').length; })); console.log('   ', n.join(' ')); assert.equal(n.slice(1).reduce((a, x) => a + +x.replace(/\D/g, ''), 0), N); });
  await test('플레이어에게는 탭도 검색 결과도 없다(레거시와 모든 책을 열어도)', async () => {
    assert.deepEqual(await picker(PL), { tab: false, all: 0, n: 0 });
    assert.deepEqual(await PL.page.evaluate(k => ({ all: PF2eData.all('equipment').filter(d => d._gm).length, list: PF2eEquip.list({ search: '자리엘' }).length, leg: PF2eEquip.legacyList({}).filter(x => x.id.startsWith(k)).length, gm: PFAdventure.items().length }), 'avernus-'), { all: 0, list: 0, leg: 0, gm: 0 });
    await PL.page.evaluate(() => { document.getElementById('modal-search').value = '검은 쇠 주화'; filterOptions(); }); await sleep(200); assert.equal(await PL.page.$$eval('#modal-options [data-gear]', l => l.length), 0); await shot(PL, '3플레이어'); await PL.page.evaluate(() => closeModal());
  });
  await test('제작법에는 나오지 않는다', async () => { await act(GM, async () => { closeModal(); addFormula(); await new Promise(r => setTimeout(r, 500)); }); assert.equal(await GM.page.$$eval('#modal-options [data-gear^="avernus-"]', l => l.length), 0); await act(GM, () => closeModal()); });
  await test('마스터가 주면 플레이어 시트에 들어오고, 수치와 횟수가 맞다', async () => {
    for (const s of ['avernus-sword-of-zariel', 'avernus-charm-of-restoration', 'avernus-hand-of-vecna', 'avernus-hellfire-warhammer', 'avernus-shield-of-the-hidden-lord']) { assert.equal(await GM.page.evaluate(() => isOverloaded()), false, '소지 한계 ' + s); await picker(GM); await give(GM, s); await sleep(200); }
    await calm([PL, GM]);
    const r = await PL.page.evaluate(() => { const o = {}; state.equip.forEach((e, i) => { const id = e._data && e._data.id || ''; if (!id.startsWith('avernus-')) return; const w = state.weapons.find(w => w._fromEquip === i), k = w && PFBridge.strikeFor(w); o[id.slice(8)] = { name: e.name, uses: GearUses.tracks(e).map(t => t.label + t.max), hit: k && k.mod, dmg: k && JSON.stringify(k.damage || k.dmg || k.formula || '').slice(0, 160), hard: e._data.hardness, hp: e._data.hp }; }); return o; });
    console.log('   ', JSON.stringify(r)); assert.equal(Object.keys(r).length, 5);
    assert.deepEqual(r['charm-of-restoration'].uses, ['힘6']); assert.equal(r['hand-of-vecna'].uses.length, 4); assert.equal(r['sword-of-zariel'].hit - r['hellfire-warhammer'].hit, 2); assert.equal(r['shield-of-the-hidden-lord'].hard, 8); assert.equal(r['shield-of-the-hidden-lord'].hp, 64); assert.deepEqual(r['shield-of-the-hidden-lord'].uses.length, 1);
    await PL.page.evaluate(() => switchTab('weapons')); await sleep(300); await PL.page.evaluate(() => { const c = [...document.querySelectorAll('.weapon-card')].find(c => /자리엘/.test(c.textContent)); if (c) c.scrollIntoView({ block: 'center' }); }); await sleep(200); await shot(PL, '4받은무기');
  });
  await test('새겨진 룬은 공식 아이템(신성한 사슬 갑옷)과 같은 방식으로 나오고, 설명에는 적히지 않는다', async () => {
    assert.deepEqual(ITEMS.filter(d => Object.values(d.system.runes || {}).some(v => Array.isArray(v) ? v.length : v) && /룬(이|을)? ?새겨/.test(d._desc_ko.replace(/<[^>]+>/g, ''))).map(d => d.name_ko), []);
    const r = await PL.page.evaluate(() => { const get = id => { const l = PF2eEquip.toLegacy(PF2eData.ref('equipment', id)), i = state.equip.findIndex(e => e._data?.id === id), e = state.equip[i] || { name: l.name_ko, _type: 'armor', _data: l }, w = state.weapons.find(w => w._fromEquip === i); return { runes: _builtRunes(e).map(r => r.id), dmg: w ? calcWeaponDamage(w).str : '' }; }; return ['holy-chain', 'avernus-sword-of-zariel', 'avernus-hellfire-warhammer', 'avernus-shield-of-the-hidden-lord'].map(get); });
    console.log('   ', JSON.stringify(r)); assert.deepEqual(r.map(x => x.runes), [['armor-potency-2', 'resilient'], ['weapon-potency-3', 'striking-greater', 'holy', 'brilliant-greater'], ['weapon-potency-1', 'striking', 'flaming'], ['reinforcing-rune-minor']]); assert.match(r[1].dmg, /^3d8/); assert.match(r[2].dmg, /^2d8.*1d6 화염/);
  });
  await test('정체가 드러나는 이름은 마스터에게만 보인다', async () => {
    const at = s => s.page.evaluate(() => { const i = state.equip.findIndex(e => e._data?.id === 'avernus-shield-of-the-hidden-lord'), e = state.equip[i]; showInfo('shield', e.name, 'e' + i); const t = document.getElementById('modal-overlay').innerText; closeModal(); return { name: e.name, t, data: JSON.stringify(e) }; });
    const g = await at(GM), p = await at(PL); assert.equal(p.name, '낡은 강철 방패'); assert.match(g.t, /숨겨진 군주의 방패\s+Shield of the Hidden Lord\s+감정\s/); assert.doesNotMatch(g.t, /진짜 이름/); assert.ok(g.t.indexOf('낡은 강철 방패') < g.t.indexOf('숨겨진 군주의 방패')); assert.doesNotMatch(p.t + p.data, /숨겨진|Hidden Lord|진짜 이름/);
    const f = await act(GM, async () => { closeModal(); openEquipBrowse(); await new Promise(r => setTimeout(r, 1200)); document.querySelector('#gear-cat-tabs [data-cat="adventure"]').click(); document.getElementById('modal-search').value = '숨겨진 군주'; filterOptions(); await new Promise(r => setTimeout(r, 300)); const l = [...document.querySelectorAll('#modal-options [data-gear]')]; l[0]?.click(); return { rows: l.map(e => e.innerText.replace(/\s+/g, ' ')), t: document.getElementById('modal-detail').innerText }; });
    console.log('   ', JSON.stringify(f.rows)); assert.equal(f.rows.length, 1); assert.match(f.rows[0], /^숨겨진 군주의 방패/); assert.match(f.t, /숨겨진 군주의 방패[^]*Shield of the Hidden Lord/); assert.doesNotMatch(f.rows[0] + f.t.slice(0, 200).split('가격')[0], /낡은|Worn/); await shot(GM, '7진짜이름'); await act(GM, () => closeModal());
    const bad = ITEMS.filter(d => d._true && new RegExp(d._true + '|지옥|디아볼릭|구층|베크나|천사|아베르누스').test(d.name_ko + d._desc_ko)).map(d => d.name_ko); assert.deepEqual(bad, []); assert.equal(ITEMS.filter(d => d._true).length, 12);
    const kn = ITEMS.filter(d => d._known); assert.equal(kn.length, 12); for (const d of kn) { const h = ITEMS.find(x => x.system.slug === d._known); assert.equal(h._true, d.name_ko); const inv = d.system.traits.value.includes('invested'); assert.deepEqual([d._gm, d.system.runes, d._count, d._spellUses], [true, h.system.runes, h._count, h._spellUses]); assert.deepEqual(h.system.rules, inv ? [] : d.system.rules); assert.deepEqual([h.system.price.value, h.system.level.value, h.system.traits.rarity], [{}, 0, 'common']); assert.ok(!h.system.traits.value.some(t => ['magical', 'unholy', 'holy', 'cursed', 'invested', 'artifact'].includes(t))); assert.doesNotMatch(d._desc_ko.replace(/<[^>]+>/g, ''), /룬(이|을)? ?새겨/); }
  });
  await test('감정: 마스터가 누르면 플레이어 시트의 이름, 설명, 특성만 바뀌고 되돌릴 수 있다', async () => {
    const SH = 'avernus-shield-of-the-hidden-lord', HM = 'avernus-hellfire-warhammer', HD = 'avernus-hand-of-vecna', find = (s, id) => s.page.evaluate(id => state.equip.findIndex(e => (e._data?.id || '').replace(/-known$/, '') === id), id);
    const iS = await find(GM, SH), iH = await find(GM, HM), iV = await find(GM, HD);
    await act(GM, ([i, v]) => { setEquipHold(i); GearUses.tap('e' + i, 'f0'); GearUses.tap('e' + v, 's-slow'); document.getElementById('shield-hp-cur').value = 50; updateShieldGauge(); save(); function setEquipHold(i) { const e = state.equip[i]; state.equip.forEach(x => { if (x._type === 'shield') x._equipped = false; }); e._holdMode = 'one'; e._equipped = true; _equipShield(e._data, e); } }, [iS, iV]); await calm([PL, GM]);
    const see = s => s.page.evaluate(([i, h, v]) => { const [e, x, y] = [i, h, v].map(n => state.equip[n]), w = state.weapons.find(w => w._fromEquip === h), k = PFBridge.strikeFor(w), info = n => { showInfo('gear', state.equip[n].name, 'e' + n); const t = document.getElementById('modal-overlay').innerText; closeModal(); return t; };
      return { sh: GearUses.tracks(e).map(t => [t.left, t.max]), n: [e.name, x.name, y.name, w.name, document.getElementById('shield-name').value], card: [...document.querySelectorAll('.weapon-card-name')].map(c => c.innerText.trim()).join('|'), keep: JSON.stringify([e._used, y._used, e._equipped, e._uid, document.getElementById('shield-hp-cur').value, k.mod, calcWeaponDamage(w).str, _builtRunes(x).map(r => r.id), _builtRunes(e).map(r => r.id), e._data.hp, e._data.hardness, GearUses.tracks(y).map(t => [t.key, t.left])]), t: [info(i), info(h), info(v)], data: JSON.stringify([e, x, y, w]) }; }, [iS, iH, iV]);
    const color = () => PL.page.evaluate(l => l.map(i => rarClass('equipment', state.equip[i])), [iS, iH, iV]); assert.deepEqual(await color(), ['', '', ''], '감정 전에는 희귀도 색이 없다');
    const a = await see(PL); assert.deepEqual(a.sh, [[0, 1]]); assert.match(a.t[0], /불 뿜기/); assert.doesNotMatch(a.t[0], /화염구|화염 벽/); assert.deepEqual(a.n, ['낡은 강철 방패', '검붉은 워해머', '말라붙은 왼손', '검붉은 워해머', '낡은 강철 방패']); assert.doesNotMatch(a.t.join(), /감정( 취소)?\n|가르가우스|베크나/);
    await act(PL, i => PFAdventure.identify('e' + i), iS); assert.equal((await see(PL)).n[0], '낡은 강철 방패', '플레이어는 감정할 수 없다');
    for (const i of [iS, iH, iV]) { await act(GM, i => { switchTab('equip'); GearUses.info('e' + i); }, i); await sleep(200); if (i === iS) await shot(GM, '11감정전'); const up = await GM.page.$eval('.gm-note', n => [...n.children].slice(0, 3).map(c => c.className.split(' ')[0])); assert.deepEqual(up, ['modal-detail-title', 'modal-detail-en', 'use-bar']); await act(GM, () => document.querySelector('.gm-note [data-identify]').click()); if (i === iS) { await sleep(300); await shot(GM, '12감정후마스터'); assert.match(await GM.page.$eval('.gm-note', n => n.innerText), /^낡은 강철 방패\s+Worn Steel Shield\s+감정 취소\s+낡은 강철 방패\. 앞면에[^]*불 뿜기/); } await act(GM, () => closeModal()); }
    await calm([PL, GM]); const b = await see(PL), g = await see(GM); console.log('   ', JSON.stringify(b.n), b.keep);
    assert.deepEqual(b.n, ['숨겨진 군주의 방패', '지옥불 워해머', '베크나의 손', '지옥불 워해머', '숨겨진 군주의 방패']); assert.deepEqual(g.n, b.n); assert.deepEqual(b.sh, [[1, 2], [1, 1]]); assert.doesNotMatch(b.t[0], /불 뿜기/); assert.equal(b.keep, a.keep); assert.ok((await color()).every(Boolean), '감정하면 희귀도 색이 나온다'); assert.match(b.card, /지옥불 워해머/); assert.match(b.card, /숨겨진 군주의 방패/); assert.doesNotMatch(b.card, /검붉은|낡은 강철/);
    assert.match(b.t[0], /불경한[^]*가르가우스[^]*지옥의 화염구[^]*지성[^]*공포의 오라/); assert.match(b.t[1], /불경한[^]*레뮤어/); assert.match(b.t[2], /리치 신 베크나[^]*카스의 검/); assert.doesNotMatch(b.t.join(), /낡은 강철|감정 취소/);
    await PL.page.evaluate(i => { switchTab('equip'); GearUses.info('e' + i); }, iS); await sleep(300); await shot(PL, '13감정후플레이어'); await PL.page.evaluate(() => closeModal());
    assert.equal(await GM.page.evaluate(() => PFAdventure.items().some(x => /-known$/.test(x.slug))), false); assert.equal(await GM.page.evaluate(i => PFAdventure.exportName(PF2eData.ref('equipment', state.equip[i]._data.id)), iS), '숨겨진 군주의 방패', '감정한 이름으로 나간다');
    const imp = await GM.page.evaluate(() => ['낡은 강철 방패', '숨겨진 군주의 방패'].map(n => PFAdventure.byName('equipment', n).system.slug)); assert.deepEqual(imp, [SH, SH + '-known'], 'Foundry 에서 올 때');
    await PL.page.reload(); await ready(PL); await calm([PL, GM]); const c = await see(PL); assert.deepEqual(c.n, b.n); assert.equal(c.keep, a.keep, '다시 열어도 그대로');
    for (const i of [iS, iH, iV]) await act(GM, i => PFAdventure.identify('e' + i), i); await calm([PL, GM]); const d = await see(PL); assert.deepEqual(d.n, a.n); assert.deepEqual(d.sh, a.sh); assert.equal(d.keep, a.keep); assert.deepEqual(d.t, a.t); assert.doesNotMatch(d.data, /가르가우스|베크나|지옥불|숨겨진/);
  });
  await test('감정: 펼친 설명과 수납함에서도 되고, 폰의 정보 창에도 나온다', async () => {
    const r = await act(GM, async () => { closeModal(); switchTab('equip'); const d = PF2eEquip.toLegacy(PF2eData.ref('equipment', 'avernus-infernal-puzzle-box')); state.equip.push({ name: d.name_ko, qty: 1, bulk: 0, _data: d, _type: null }); state.containers.push({ name: '시험 가방', items: [{ name: d.name_ko, qty: 1, bulk: 0, _data: { ...d }, _type: null, _spells: [] }] }); renderEquip(); renderContainers(); const o = [];
      for (const ref of ['e' + (state.equip.length - 1), 'c' + (state.containers.length - 1) + '.0']) { document.querySelector(`.equip-card[data-ref="${ref}"] .equip-card-main`).click(); const q = () => document.querySelector('.equip-inline-detail'); const x = q().innerText; q().querySelector('[data-identify]').click(); o.push([/지옥의 수수께끼 상자\s+Infernal Puzzle Box\s+감정\s/.test(x), GearUses.at(ref).name, /데빌과 필멸자/.test(q()?.innerText || ''), /감정 취소/.test(q()?.innerText || '')]); q().querySelector('[data-identify]').click(); o.push(GearUses.at(ref).name); }
      const phone = infoCardHtml(GearUses.entry(state.equip.at(-1)), 'gear', true, 'e' + (state.equip.length - 1)); state.equip.pop(); state.containers.pop(); renderEquip(); renderContainers(); save(); return { o, phone: /gm-note[^]*data-identify/.test(phone) }; });
    const ok = [true, '지옥의 수수께끼 상자', true, true]; assert.deepEqual(r, { o: [ok, '수수께끼 상자', ok, '수수께끼 상자'], phone: true }); await calm([PL, GM]);
  });
  await test('받은 아이템의 횟수를 플레이어가 쓰면 마스터에게도 보인다', async () => {
    const i = await PL.page.evaluate(() => state.equip.findIndex(e => e._data && e._data.id === 'avernus-charm-of-restoration')); await act(PL, i => GearUses.tap('e' + i, 'q'), i); await calm([PL, GM]);
    assert.equal(await GM.page.evaluate(i => GearUses.tracks(state.equip[i])[0].left, i), 5);
    await PL.page.evaluate(i => { switchTab('equip'); showItemDetail(state.equip[i], 'e' + i); }, i); await sleep(400); await shot(PL, '5받은가호'); await PL.page.evaluate(() => closeModal());
  });
  await test('전부 줘 보기: 설명, 그림, 계산', async () => {
    const r = await GM.page.evaluate(async () => { const o = { bad: [], uses: [], spells: [] }; for (const c of PFAdventure.items()) { const d = PF2eEquip.toLegacy(PF2eData.ref('equipment', c.slug)), e = { name: d.name_ko, qty: 1, _data: d }, box = document.createElement('div'); box.innerHTML = resolveDescRefs(PF2eData.enrichDesc(d.desc)); const t = box.textContent;
      if (/@|\[\[|undefined|NaN|부록|효과: /.test(t)) o.bad.push(d.name_ko + ': ' + (t.match(/.{0,20}(@|\[\[|undefined|NaN|부록|효과: ).{0,30}/) || [])[0]); for (const l of box.querySelectorAll('[data-ref]')) if (/[a-z]{4}/i.test(l.textContent)) o.bad.push(d.name_ko + ' 링크 ' + l.textContent);
      if ((d.traits || []).some(x => /^[a-z]/.test(x))) o.bad.push(d.name_ko + ' 특성 ' + d.traits); const im = await fetch('data/icons/' + iconRelPath('equipment', d)); if (!im.ok) o.bad.push(d.name_ko + ' 그림'); 
      const u = GearUses.tracks(e).map(x => x.label + x.max); if (u.length) o.uses.push(d.name_ko + '=' + u.join('/')); const s = GearUses.spells(e); if (s) o.spells.push(d.name_ko + '=' + s.list.map(x => x.name + x.ranks) + (s.pick || '')); } return o; });
    if (process.env.DUMP) console.log(r.uses.join('\n'), '\n주문', r.spells.join('\n')); assert.deepEqual(r.bad, []);
    const miss = await PL.page.evaluate(async () => { const ids = [...new Set([...(PF2eData.whole('equipment'))].filter(d => d._gm))], keep = JSON.stringify(state.equip); for (const d of ids) { const l = PF2eEquip.toLegacy(d); state.equip.push({ name: l.name_ko, qty: 1, bulk: 0, _data: l, _type: ['weapon', 'armor', 'shield'].includes(d.type) ? d.type : null }); } recalcAll(); renderEquip(); const c = PFBridge.current(), u = ((c && c.ledger && c.ledger.unresolved) || []).filter(x => /avernus/.test(JSON.stringify(x))); state.equip = JSON.parse(keep); recalcAll(); renderEquip(); return u; }); assert.deepEqual(miss, []);
  });
  await test('마스터가 새긴 모험의 룬을 플레이어도 눌러 볼 수 있다', async () => {
    const ID = await GM.page.evaluate(() => PFAdventure.runes()[0]?.id); assert.ok(ID, '모험 룬 없음');
    await GM.page.evaluate(id => engraveRune(state.equip.findIndex(e => e._data?.id === 'avernus-hellfire-warhammer'), PFAdventure.runes().find(r => r.id === id)), ID); await calm([PL, GM]);
    await PL.page.evaluate(() => switchTab('weapons')); await sleep(200);
    const r = await PL.page.evaluate(async id => { const e = state.equip.find(e => e._data?.id === id), row = [...document.querySelectorAll('.weapon-card .sub-r')].find(x => x.innerText.includes(e.name)); row.click(); await new Promise(r => setTimeout(r, 500)); const sel = document.querySelector('#modal-options .opt-row.selected')?.dataset.gear, text = document.getElementById('modal-detail').innerText, drop = !!document.querySelector('.ps-clear'); return { sel, long: text.length > 60, drop, name: e.name }; }, ID);
    console.log('   ', JSON.stringify(r)); await shot(PL, '6전용룬'); assert.deepEqual([r.sel, r.long, r.drop], [ID, true, true]);
    assert.equal(await PL.page.evaluate(() => [...document.querySelectorAll('.growth-slot-sub')].some(e => /라샌더/.test(e.parentElement.textContent))), false, '붙일 무기를 고르는 칸이 없다');
    await PL.page.evaluate(() => { closeModal(); document.querySelector('.weapon-card .sub-r.add,.weapon-card .add')?.closest('.sub-r').click(); }); await sleep(400); assert.equal(await PL.page.$$eval('#modal-options [data-gear^="avernus-"]', l => l.length), 0, '고르는 목록에는 없다'); await PL.page.evaluate(() => closeModal());
  });
  const heads = s => s.page.evaluate(() => { const o = []; for (const e of document.getElementById('modal-options').children) if (e.classList.contains('opt-section-header')) o.push([e.textContent, 0]); else if (e.classList.contains('opt-row')) { if (!o.length) o.push(['', 0]); o.at(-1)[1]++; } return o; });
  await test('고르는 창의 묶음: 모험용은 마스터에게만 따로 나온다(장비, 무기, 룬)', async () => {
    const open = (s, fn, arg) => act(s, async ([fn, arg]) => { closeModal(); window[fn](...arg); await new Promise(r => setTimeout(r, 1200)); }, [fn, arg]);
    await open(GM, 'openEquipBrowse', []); let h = await heads(GM); console.log('   ', JSON.stringify(h)); assert.deepEqual(h.map(x => x[0]), ['고를 수 있는 아이템', '모험용']); assert.equal(h[1][1], N); await GM.page.evaluate(() => document.querySelectorAll('#modal-options .opt-section-header')[1].scrollIntoView()); await shot(GM, '8묶음');
    await act(GM, () => document.querySelector('#gear-cat-tabs [data-cat="adventure"]').click()); assert.deepEqual(await heads(GM), [['', N]]);
    await open(GM, 'openEquipBrowse', ['weapon']); h = await heads(GM); assert.equal(h.at(-1)[0], '모험용');
    await open(PL, 'openEquipBrowse', []); h = await heads(PL); assert.equal(h.length, 1); assert.equal(h[0][0], '');
    const rune = s => act(s, async () => { closeModal(); switchTab('weapons'); await new Promise(r => setTimeout(r, 300)); const c = [...document.querySelectorAll('.weapon-card')].find(c => /검붉은 워해머/.test(c.innerText)), r = [...c.querySelectorAll('.sub-r')].find(x => /라샌더/.test(x.innerText)); r.click(); await new Promise(r => setTimeout(r, 800)); });
    await rune(GM); h = await heads(GM); console.log('    룬', JSON.stringify(h)); assert.deepEqual(h.map(x => x[0]), ['현재 선택', '고를 수 있는 룬']); assert.equal(h[0][1], 1); await shot(GM, '9룬묶음');
    await act(GM, async () => { closeModal(); const c = [...document.querySelectorAll('.weapon-card')].find(c => /자리엘의 검/.test(c.innerText)); [...c.querySelectorAll('.sub-r')].find(x => /룬 추가/.test(x.innerText)).click(); await new Promise(r => setTimeout(r, 800)); }); h = await heads(GM); console.log('    룬 추가', JSON.stringify(h)); assert.deepEqual(h.map(x => x[0]), ['고를 수 있는 룬', '모험용']); assert.equal(h[1][1], 1);
    await rune(PL); h = await heads(PL); assert.deepEqual(h.map(x => x[0]), ['현재 선택', '고를 수 있는 룬']); await act(PL, () => closeModal()); await act(GM, () => closeModal());
  });
  await test('배경: 모험용으로 따로 나오고, 마스터가 고르면 플레이어 시트에 그대로 들어간다', async () => {
    const open = s => act(s, async () => { closeModal(); openModal('background'); await new Promise(r => setTimeout(r, 800)); });
    await open(PL); assert.ok(!(await heads(PL)).some(x => /모험/.test(x[0]))); assert.equal(await PL.page.evaluate(() => document.getElementById('modal-options').innerText.includes('얼굴 없는 자')), false); await act(PL, () => closeModal());
    await open(GM); let h = await heads(GM); console.log('   ', JSON.stringify(h)); assert.deepEqual(h.map(x => x[0]), ['현재 선택', '고를 수 있는 항목', '모험용']); assert.equal(h[2][1], 1);
    await act(GM, async () => { const r = [...document.querySelectorAll('#modal-options .opt-row')].find(x => x.innerText.includes('얼굴 없는 자')); r.scrollIntoView(); r.click(); await new Promise(r => setTimeout(r, 400)); }); await shot(GM, '10배경');
    await act(GM, () => { const o = window.confirm; window.confirm = () => true; try { confirmModal(); } finally { window.confirm = o; } }); await calm([PL, GM]); await sleep(500);
    const see = s => s.page.evaluate(() => ({ id: state.selectedBackground?.id, name: state.selectedBackground?.name, lore: (state._loreSources || []).map(l => l.name), feat: Object.values(state.feats).flat().filter(f => f && f._fromBackground).map(f => f.name), dec: PF2eData.get('backgrounds', 'avernus-faceless') }));
    const g = await see(GM), p = await see(PL); console.log('   ', JSON.stringify(p)); assert.equal(p.id, 'avernus-faceless'); assert.deepEqual(p, g); assert.match(p.name, /^얼굴 없는 자$/); assert.ok(p.lore.some(x => /연극/.test(x))); assert.ok(p.feat.some(x => /매력적인 거짓말쟁이/.test(x)));
    await open(PL); h = await heads(PL); assert.equal(h[0][0], '현재 선택'); assert.equal(h.length, 2); await act(PL, () => closeModal());
    await open(GM); h = await heads(GM); assert.deepEqual(h.map(x => x[0]), ['현재 선택', '고를 수 있는 항목']); await act(GM, () => closeModal());
  });
  await test('모험을 꺼도 받은 아이템은 그대로다', async () => {
    await BK.page.click('.bk input'); await BK.page.click('#bk-save'); await GM.page.waitForSelector('#books-notice', { timeout: 6000 }); await Promise.all([GM.page.waitForNavigation({ timeout: 20000 }), GM.page.click('#books-notice button')]); await ready(GM); await calm([PL, GM]);
    assert.equal((await picker(GM)).tab, false); await act(GM, () => closeModal()); assert.equal(await GM.page.evaluate(() => state.equip.filter(e => (e._data && e._data.id || '').startsWith('avernus-') && !e._isRune).length), 5); assert.ok(charData(P).equip.some(e => e.name === '자리엘의 검'));
  });
  await test('화면 오류 없음', async () => assert.deepEqual([PL.errors, GM.errors, BK.errors], [[], [], []]));
} catch (e) { console.log('멈춤', e.stack.slice(0, 700)); process.exitCode = 1; }
await finish(bs);
