// 룬, 두루마리, 완드, 스태프의 왕복 — ① 시트에서 갖춘 장비를 내보낸 파일의 내용 ② 그 파일을 Foundry가 읽어 만든 캐릭터(actors/T-gear.json)를 다시 가져온 결과
// 사용(dev 폴더에서): sh tools/oracle/serve.zsh 뒤 node tools/gear_roundtrip_test.mjs [내보낸 파일을 둘 폴더]
import fs from 'fs'; import path from 'path'; import assert from 'node:assert/strict';
import { launch, openPage, HERE } from './oracle/lib.mjs';
const OUT = process.argv[2], ACTOR = path.join(HERE, 'actors', 'T-gear.json');
const b = await launch(), { p, log } = await openPage(b);
const save = JSON.parse(fs.readFileSync(path.join(HERE, 'golden', 'fighter-10.json'), 'utf8')).save;
// 장비를 견주기 좋은 모양으로: 물건, 룬, 담긴 주문, 쓴 횟수
await p.evaluate(() => { window.__sum = () => {
  const id = e => (e._data || {}).id, R = l => l.map(r => r._data.id).sort(), one = (e, runes) => { const o = { id: id(e), qty: +e.qty || 1 }; if (e._equipped) o.on = 1; if (runes.length) o.runes = R(runes); if (e._spells) o.spells = e._spells.map(x => x.id + ':' + x.rank).sort(); const t = GearUses.tracks(e).filter(x => x.left < x.max && !x.over).map(x => x.max - x.left); if (t.length) o.used = t; return o; };
  const by = l => l.map(x => JSON.stringify(x)).sort();
  return { top: by(state.equip.filter(e => !(e._isRune && e._attachedTo != null)).map(e => one(e, state.equip.filter(r => r._isRune && r._attachedTo === state.equip.indexOf(e))))), bags: by(state.containers.map(c => ({ name: c.name, items: by((c.items || []).map(e => one(e, e._runes || []))) }))) };
}; });
const made = await p.evaluate(async save => {
  _resetSheetForSwitch(); loadData(save); await new Promise(r => setTimeout(r, 300)); state.equip = []; state.containers = []; state.weapons = []; _equipQuiet = true;
  const cat = getRuneCatalog(), rune = s => cat.find(r => r.id === s), errs = [];
  const give = (s, mode) => { const n = state.equip.length; const adv = s.startsWith('avernus-') && (PF2eData.whole('equipment').find(d => d.system.slug === s)); modalSelected = s === 'blank-staff' ? GearUses.blankStaff() : adv ? PF2eEquip.toLegacy(adv) : PF2eEquip.toLegacy(PF2eData.ref('equipment', s)); _equipGiveMode = mode || null; equipBrowseGive(); renderWeapons(); return state.equip.length > n ? n : state.equip.findIndex(e => e._data?.id === s); };
  const carve = (i, ...l) => l.forEach(s => { const r = rune(s); if (r) engraveRune(i, r); else errs.push('룬 없음 ' + s); });
  const spell = (i, ...l) => { state.equip[i]._spells = l.map(([s, rank]) => { const d = PF2eSpell.getSpellLegacy(s); if (!d) errs.push('주문 없음 ' + s); return { id: s, name: d.name_ko, rank }; }); };
  carve(give('longsword'), 'weapon-potency-2', 'striking-greater', 'flaming-greater', 'vitalizing');
  carve(give('warhammer'), 'quickstrike');
  carve(give('shortsword'), 'weapon-potency-1', 'striking', 'animated');
  carve(give('breastplate', 'wear-armor'), 'armor-potency-2', 'resilient', 'energy-resistant-fire', 'slick');
  carve(give('leather-armor'), 'armor-potency-1');
  carve(give('steel-shield', 'equip-shield'), 'reinforcing-rune-minor', 'shield-boss');
  spell(give('scroll-of-3rd-rank-spell'), ['fireball', 3]); spell(give('scroll-of-5th-rank-spell'), ['fireball', 5]);
  const w = give('magic-wand-2nd-rank-spell'); spell(w, ['invisibility', 2]); GearUses.tap('e' + w, GearUses.tracks(state.equip[w])[0].key);
  give('magic-wand-1st-rank-spell'); give('staff-of-fire');
  spell(give('blank-staff'), ['shield', 0], ['heal', 1], ['fear', 1], ['invisibility', 2]);
  give('avernus-sword-of-zariel'); const loose = give('frost'); state.equip[loose].qty = 1;
  state.equip.push(Object.assign({}, { name: '배낭', qty: 1, bulk: 0, _type: null, _data: PF2eEquip.getEquipLegacy('backpack') })); addContainer?.length; state.containers.push({ name: '배낭', items: [], ignoreBulk: false });
  const bagSword = give('greatsword'); carve(bagSword, 'weapon-potency-1', 'striking', 'frost'); moveToContainer(bagSword, 0);
  const bagScroll = give('scroll-of-1st-rank-spell'); spell(bagScroll, ['heal', 1]); moveToContainer(bagScroll, 0);
  _equipQuiet = false; recalcAll(); renderEquip(); const out = PFExport.build(); return { errs, build: out.json.build, warn: out.warnings, sum: __sum() };
}, save);
if (OUT) fs.writeFileSync(path.join(OUT, 'T-gear.json'), JSON.stringify({ success: true, build: { ...made.build, name: 'T-gear' } }));
const B = made.build, W = n => B.weapons.find(w => w.name === n), A = n => B.armor.find(a => a.name === n), E = n => B.equipment.filter(e => e[0] === n || e[0].startsWith(n));
if (process.env.DUMP) console.log(JSON.stringify(B.weapons), '\n', JSON.stringify(B.armor), '\n', JSON.stringify(B.equipment), '\n', made.warn, made.sum);
assert.deepEqual(made.errs, []);
const w3 = w => [w.pot, w.str, w.runes];
assert.deepEqual(w3(W('Longsword')), [2, 'greaterStriking', ['Greater Flaming', 'Disrupting']]);
assert.deepEqual(w3(W('Warhammer')), [0, '', ['Speed']]); assert.deepEqual(w3(W('Shortsword')), [1, 'striking', ['Dancing']]);
assert.deepEqual([A('Breastplate').pot, A('Breastplate').res, A('Breastplate').runes.slice().sort(), A('Breastplate').worn], [2, 'resilient', ['Fire Resistant', 'Slick'], true]);
assert.deepEqual([A('Leather Armor').pot, A('Leather Armor').worn], [1, false]); assert.deepEqual(A('Steel Shield').runes, ['Reinforcing Rune (Minor)']); assert.ok(W('Shield Boss'));
const sp = B.equipment.filter(e => e[3]?.spells).map(e => e[3].spells.map(s => s.slug + s.rank).join() + (e[3].used ? '/' + e[3].used : '') + (e[2] ? '@bag' : '')).sort();
assert.deepEqual(sp, ['fireball3', 'fireball5', 'heal1@bag', 'invisibility2/1']);
assert.deepEqual(B.weapons.find(w => w.spells).spells.map(s => s.slug + s.rank), ['shield0', 'heal1', 'fear1', 'invisibility2']);
assert.equal(B.weapons.find(w => w.ko)?.ko, '자리엘의 검'); assert.deepEqual(w3(B.weapons.find(w => w.ko)), [3, 'greaterStriking', []], '완성품의 룬'); const gs = W('Greatsword'); assert.deepEqual([...w3(gs), !!gs.container], [1, 'striking', ['Frost'], true]); assert.ok(gs.container in B.equipmentContainers);
assert.deepEqual(made.warn.filter(x => /룬|주문/.test(x)), []); console.log('내보내기 통과');
if (fs.existsSync(ACTOR)) {
  const back = await p.evaluate(async a => { window.confirm = () => true; const rep = await PFImport.apply(a); return { sum: __sum(), miss: rep.missing, modal: document.querySelector('#modal-overlay:not(.hidden) .modal-title')?.textContent || null }; }, JSON.parse(fs.readFileSync(ACTOR, 'utf8')));
  if (process.env.DUMP) console.log(back);
  assert.deepEqual(back.miss, []); assert.deepEqual(back.sum.top, made.sum.top); assert.deepEqual(back.sum.bags, made.sum.bags); console.log('Foundry를 거쳐 돌아온 장비가 처음과 같음');
} else console.log('actors/T-gear.json 없음: 되가져오기는 건너뜀');
assert.deepEqual(log.filter(x => /PAGEERR/.test(x)), []); await b.close(); process.exit();
