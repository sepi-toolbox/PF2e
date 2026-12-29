// 두 화면(플레이어와 마스터)이 같은 캐릭터의 장비를 동시에 고친다. 다 가라앉은 뒤 두 화면과 저장본이 같은지,
// 룬이 새긴 물건에 그대로 붙어 있는지, 무기 카드가 하나씩인지 본다. ROUNDS, SEED 로 조절.
import { assert, launch, sleep, seed, charData, openSheet, act, calm, finish, golden } from './sheet_sync_lib.mjs';
const OWNER = { uid: 'D11melTRb6VFObMbKvkP4t3Flgv2', displayName: 'GM', email: 'g@test' }, P = 'users/P1/characters/slot1', ROUNDS = +(process.env.ROUNDS || 25), SEED = +(process.env.SEED || 1);
setTimeout(() => { console.log('시간 초과'); process.exitCode = 1; finish(bs); }, 170000).unref();
const bs = await Promise.all([launch(), launch()]);
let s = SEED * 7919 + 13; const rnd = n => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 2147483648 * n); };
const hero = golden('fighter-05'); hero.equip = []; hero.weapons = []; hero.containers = [{ name: '가방', items: [] }]; hero.fields.name = '동시';
seed(P, { data: JSON.stringify(hero), name: '동시', sessionId: 'S1' });
seed('sessions/S1', { gmUid: OWNER.uid, joinCode: 'ABCDEF', name: '시험 세션', players: { P1: { displayName: '플레이어', slotId: 'slot1' } } });
const ready = s => s.page.waitForFunction(() => { try { return catalogsReady() && CharSync.isOpen(); } catch (e) { return false; } }, { timeout: 40000 });
// 룬마다 새긴 물건을 이름에 적어 둔다: 다른 물건으로 옮겨 붙으면 드러난다
const doIt = (sh, a, b, c, who) => act(sh, (a, b, c, who) => {
  const G = ['longsword', 'greatsword', 'breastplate', 'steel-shield', 'dagger', 'leather-armor'], R = { weapon: ['weapon-potency-1', 'weapon-potency-2', 'striking', 'flaming', 'frost', 'keen'], armor: ['armor-potency-1', 'resilient', 'slick'], shield: ['reinforcing-rune-minor', 'shield-boss'] };
  const main = state.equip.map((e, i) => e._isRune ? -1 : i).filter(i => i >= 0), i = main[b % (main.length || 1)], bag = state.containers[0]; _equipQuiet = true;
  if (a < 3 || !main.length) { modalSelected = PF2eEquip.toLegacy(PF2eData.ref('equipment', G[b % G.length])); _equipGiveMode = null; equipBrowseGive(); const e = state.equip.findLast(e => !e._isRune); e.memo = who + '-' + (window.__n = (window.__n || 0) + 1); save(); return '받기 ' + e.memo; }
  if (a < 7) { const e = state.equip[i], id = R[e._type][c % R[e._type].length], r = getRuneCatalog().find(r => r.id === id); engraveRune(i, r); const k = state.equip.find(x => x._isRune && x._attachedTo === state.equip.indexOf(e) && x._data.id === id); if (k) { k.memo = e.memo; save(); } return '새기기 ' + e.memo + ' ' + id; }
  if (a < 8) { const m = state.equip[i].memo; const w = state.weapons.findIndex(w => w._fromEquip === i); if (w >= 0 && state.equip[i]._type === 'weapon') removeWeapon(w); else removeEquip(i); return '지우기 ' + m; }
  if (a < 9) { const m = state.equip[i].memo; moveToContainer(i, 0); return '넣기 ' + m; }
  if (bag && bag.items.length) { const m = bag.items[0].memo; moveFromContainer(0, 0, 'main'); return '꺼내기 ' + m; } return '-';
}, a, b, c, who);
const look = sh => sh.page.evaluate(() => { const one = e => (e.memo || '?') + ':' + e._data.id; return { gear: state.equip.map((e, i) => e._isRune ? null : one(e) + '[' + _getAttachedRunes(i).map(r => r._data.id + (r.memo === e.memo ? '' : '!!' + r.memo)).sort() + ']').filter(Boolean).sort(), loose: state.equip.filter(e => e._isRune && !state.equip[e._attachedTo]).map(one), bag: state.containers.flatMap(c => c.items.map(e => one(e) + '[' + (e._runes || []).map(r => r._data.id).sort() + ']')).sort(), cards: state.equip.map((e, i) => e._type === 'weapon' ? state.weapons.filter(w => w._fromEquip === i).length : 1).filter(n => n !== 1).length, ghosts: state.weapons.filter(w => !state.equip[w._fromEquip]).length }; });
let bad = 0;
try {
  const [PL, GM] = await Promise.all([openSheet(bs[0], { uid: 'P1', displayName: '플레이어', email: 'p@test' }, ''), openSheet(bs[1], OWNER, '?gmsession=S1')]);
  await sleep(1500); await ready(PL); await ready(GM);
  for (const x of [PL, GM]) x.page.on('dialog', d => d.accept().catch(() => {}));
  for (let n = 0; n < ROUNDS; n++) {
    const args = () => [rnd(10), rnd(99), rnd(99)], before = await look(PL), did = await Promise.all([doIt(PL, ...args(), 'P'), doIt(GM, ...args(), 'G')]);
    await calm([PL, GM]); const [a, b] = [await look(PL), await look(GM)], say = [];
    if (JSON.stringify(a) !== JSON.stringify(b)) say.push('두 화면이 다름 ' + JSON.stringify(b));
    if (/!!/.test(JSON.stringify(a))) say.push('룬이 다른 물건에 붙음'); if (a.cards || a.ghosts) say.push('무기 카드 어긋남'); if (a.loose.length > before.loose.length) say.push('떨어진 룬 ' + a.loose);
    const saved = charData(P).equip.filter(e => !e._isRune).length; if (saved !== a.gear.length) say.push('저장본 ' + saved);
    if (say.length) { bad++; console.log(n, did.join(' + '), '|', say.join(' / '), '\n   앞', JSON.stringify(before), '\n   뒤', JSON.stringify(a)); if (bad > 3) break; }
  }
  assert.deepEqual([PL.errors, GM.errors], [[], []]);
} catch (e) { console.log('멈춤', e.stack.slice(0, 900)); bad++; }
console.log(bad ? 'FAIL ' + bad : 'gear_sync_test 통과 ' + ROUNDS + '번'); process.exitCode = bad ? 1 : 0; await finish(bs);
