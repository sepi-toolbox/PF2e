// 피해 굴림 검사 — 무기 카드와 주문에 적힌 피해가 굴림에 빠짐없이 들어가는지, 완성품에 새겨진 룬 피해도 나오는지 본다
import { launch, openPage } from './oracle/lib.mjs';
import assert from 'node:assert/strict';
const b = await launch(); const { p } = await openPage(b);
await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 });
const R = await p.evaluate(async () => {
  try { selectMode('player'); } catch (e) {}
  state.selectedClass = PF2eClass.getClassLegacy('fighter'); applyClassDefaults(state.selectedClass);
  const o = { text: {}, bad: [], n: 0 };
  // 3D를 끄고 주사위 눈을 모두 1로 고정하면 합계 = 주사위 수 + 수정치
  window.PFDice = null; Math.random = () => 0;
  let last; DiceRoller.onRoll(e => { last = e; });
  const roll = async s => { last = null; DiceRoller.rollDamage(s, 'x'); for (let i = 0; i < 60 && !last; i++) await new Promise(r => setTimeout(r, 50)); const t = last; return t && { total: t.total, n: t.dice.length, detail: t.detail }; };
  const give = slug => { state.equip = []; state.weapons = []; modalSelected = PF2eEquip.toLegacy(PF2eData.ref('equipment', slug)); equipBrowseGive(); return state.weapons.find(w => w._fromEquip === 0); };
  const str = w => calcWeaponDamage(w).str;
  // 식의 숫자를 따로 세어 해석 결과와 맞춘다(지속 피해 포함)
  const count = s => { let d = 0, f = 0; const r = s.replace(/(\d+)d(\d+)/g, (_, n) => { d += +n; return ''; }); r.replace(/([+-]?)\s*(\d+)/g, (_, g, n) => { f += g === '-' ? -n : +n; }); return d + '|' + f; };
  const parsed = s => { let d = 0, f = 0; DiceRoller.parseDamage(s).forEach(p => { p.dice.forEach(x => { d += x.count; }); f += p.flat; }); return d + '|' + f; };
  const chk = (id, s) => { o.n++; if (count(s) !== parsed(s) || /undefined|NaN|[a-z]{3}/.test(s.replace(/\d*d\d+/g, ''))) o.bad.push([id, s, count(s), parsed(s)]); };
  for (const d of PF2eData.whole('equipment')) if (d.type === 'weapon') { try { const w = give(d.system.slug); if (w) { const s = str(w); if (/\d/.test(s)) chk(d.system.slug, s); } } catch (e) { o.bad.push([d.system.slug, e.message]); } }
  for (const s of PF2eSpell.spellList()) if (s.damageFormula && !s.damageFormula.includes('@')) chk(s.id, s.damageFormula);
  for (const s of ['smoking-sword', 'searing-blade', 'avernus-hellfire-warhammer', 'glacier-hammer', 'lifes-last-breath', 'bottled-sunlight-moderate', 'chimeras-claw']) { const w = give(s); const t = str(w); o.text[s] = [t, await roll(t)]; }
  { const w = give('smoking-sword'); state.coreToggles = { 'stoke-flames': true }; PFBridge.refresh && PFBridge.refresh(); try { recalcAll(); } catch (e) {} const t = str(w); o.text.stoked = [t, await roll(t)]; state.coreToggles = {}; }
  // 붙인 룬: 늘 붙는 것은 식에, 언데드에게만 붙는 것은 내역에만. 같은 룬이 겹치면 한 번만
  { const put = (weapon, rune) => { const w = give(weapon); modalSelected = getRuneCatalog().find(r => r.id === rune); equipBrowseGive(); const i = state.equip.length - 1; state.equip[i]._attachedTo = 0; applyAttachedRunes(0); return w; };
    o.frost = str(put('longsword', 'frost')); const g = put('longsword', 'vitalizing'); o.giant = [str(g), weaponRuneDamage(g)]; o.dup = str(put('searing-blade', 'flaming')); }
  o.spell = [PF2eSpell.getSpellLegacy('withering-grasp').damageFormula]; o.spell.push(await roll(o.spell[0]));
  o.extra = await (async () => { last = null; DiceRoller.rollDamage('1d8+4 참격 + 1d6 화염', 'x', 2); for (let i = 0; i < 60 && !last; i++) await new Promise(r => setTimeout(r, 50)); return [last.total, last.detail]; })();
  // 카드를 눌러 굴려도 같은 값
  give('smoking-sword'); renderWeapons(); last = null; document.querySelector('#weapons-list .weapon-stat-dmg').click(); document.querySelector('#brm-roll').click(); await new Promise(r => setTimeout(r, 1500)); o.click = last && [last.total, last.detail]; o.toast = document.querySelector('.dice-toast')?.innerText;
  give('searing-blade'); renderWeapons(); openProfInfo('strike', 0); o.card = document.querySelector('#profinfo-overlay .modal').innerText.replace(/\s+/g, ' ').slice(0, 500);
  return o;
});
if (process.argv.includes('-v')) console.log(JSON.stringify(R, null, 1));
assert.deepEqual(R.bad, []); assert.ok(R.n > 1000, '검사한 수 ' + R.n);
const T = R.text, is = (k, str, total, detail) => { assert.equal(T[k][0], str); assert.equal(T[k][1].total, total); assert.equal(T[k][1].detail, detail); };
is('smoking-sword', '1d8 참격 +1 화염', 2, '참격 1, 화염 1');
is('stoked', '1d8 참격 + 1d6 화염', 2, '참격 1, 화염 1');
is('searing-blade', '3d8 참격 + 1d6 화염', 4, '참격 3, 화염 1');
is('avernus-hellfire-warhammer', '2d8 타격 + 1d6 화염', 3, '타격 2, 화염 1');
is('lifes-last-breath', '3d8 참격 + 1d4 영혼 + 1d6 지속 출혈', 4, '참격 3, 영혼 1. 턴 끝에 1d6 지속 출혈');
assert.equal(R.frost, '1d8 참격 + 1d6 냉기');
assert.equal(R.giant[0], '1d8 참격'); assert.equal(R.giant[1][0].when, '언데드에게');
assert.equal(R.dup, '3d8 참격 + 1d6 화염');
assert.equal(R.spell[1].total, 1); assert.equal(R.spell[1].detail, '턴 끝에 1d4 지속 공허');
assert.deepEqual(R.extra, [8, '참격 7, 화염 1']);
assert.deepEqual(R.click, [2, '참격 1, 화염 1']); assert.match(R.toast, /연기 나는 검 피해/);
assert.match(R.card, /치명타 때 \+1d10 지속 화염/);
console.log('피해 굴림', R.n + '건 통과');
await b.close(); process.exit();
