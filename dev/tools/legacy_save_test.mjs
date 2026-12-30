// 옛 저장본: 지금은 없어진 칸(전투 메모, 장비 메모, 언어 글상자, 옛 슬롯 모양)이 들어 있어도 끝까지 불러오고, 적어 둔 글을 잃지 않는다.
//   예전에는 없어진 칸에 값을 쓰려다 오류가 나서 그 뒤(체력, 숙련, 재주, 장비)가 통째로 안 불려 왔다.
// 사용: 이 폴더에서 정적 서버를 띄우고 node tools/legacy_save_test.mjs
import assert from 'node:assert/strict'; import fs from 'fs'; import path from 'path'; import { launch, openPage, HERE } from './oracle/lib.mjs';
const b = await launch(), { p, log } = await openPage(b); let ok = 0; const t = (n, f) => { f(); ok++; console.log('  통과', n); };
const base = JSON.parse(fs.readFileSync(path.join(HERE, 'golden', 'wizard-10.json'))).save;
const load = d => p.evaluate(d => { _resetSheetForSwitch(); loadData(structuredClone(d)); recalcAll(); return { save: JSON.parse(JSON.stringify(collectData())), notes: document.getElementById('f-notes').value, calc: PFBridge.error ? String(PFBridge.error).split('\n')[0] : null, hp: document.getElementById('hp-max').value }; }, d);
try {
  const clean = await load(base); log.length = 0;
  const old = structuredClone(base); Object.assign(old.fields, { notes: '내 메모', combatNotes: '횃불을 든다', equipNotes: '밧줄은 말에게', languages: '특성: 인간' });
  const r = await load(old);
  t('오류 없이 불러온다', () => assert.deepEqual(log, []));
  t('메모를 잃지 않는다', () => assert.equal(r.notes, '내 메모\n\n전투 메모: 횃불을 든다\n\n장비 메모: 밧줄은 말에게'));
  t('뒤의 자료까지 다 불러온다', () => { const a = structuredClone(r.save), c = structuredClone(clean.save); delete a.fields; delete c.fields; assert.deepEqual(a, c); });
  t('없어진 칸은 다시 저장하지 않는다', () => { for (const k of ['combatNotes', 'equipNotes', 'languages']) assert.ok(!(k in r.save.fields), k); });
  const again = await load(r.save), twice = await load(old);
  t('다시 열어도 글이 겹치지 않는다', () => { assert.equal(again.notes, r.notes); assert.equal(twice.notes, r.notes); });
  const nest = structuredClone(JSON.parse(fs.readFileSync(path.join(HERE, 'golden', 'fighter-05.json'))).save); nest.spellSlots = { 1: { max: { max: { max: '2' } }, checks: [true] } };
  const n = await load(nest); t('겹겹이 싸인 옛 슬롯 값도 읽는다', () => { assert.deepEqual(log, []); assert.ok(typeof n.save.spellSlots[1].max !== 'object'); });
  const broken = structuredClone(base); broken.equip = [null, ...broken.equip]; broken.containers = {}; broken.formulas = {}; broken.boosts.lv5 = null;
  const f = await load(broken); t('깨진 목록이 섞여 있어도 나머지를 살린다', () => { assert.deepEqual(log, []); assert.equal(f.save.equip.length, clean.save.equip.length); });
  // 재주, 주문, 가방 속 물건의 목록에 빈 원소가 끼어도 계산이 멈추지 않는다(전에는 수치가 모두 비었다)
  const holes = structuredClone(base); holes.feats.class = [null, ...holes.feats.class]; holes.feats.skill = 'x'; holes.spells.focus = [null, ...holes.spells.focus]; holes.spells.known = null;
  holes.containers = [{ name: '자루', items: [null, { name: '밧줄', qty: 1, bulk: 0 }] }, 'x']; holes.boosts.ancFree = 'x'; holes.boosts.cls = ['int'];
  const h = await load(holes); t('목록 안의 빈 원소를 빼고 계산한다', () => { assert.deepEqual(log, []); assert.equal(h.calc, null); assert.equal(h.hp, clean.hp); assert.equal(h.save.feats.class.length, clean.save.feats.class.length); assert.equal(h.save.containers[0].items.length, 1); });
  // 초상은 올린 그림만 받는다. 받은 파일에 바깥 주소가 적혀 있으면 버린다(열 때 그 주소로 요청이 나가지 않게)
  const out = structuredClone(base); out.portrait = 'https://example.invalid/p.png';
  const o = await load(out); t('초상에 바깥 주소가 적힌 저장본은 초상을 버린다', () => assert.equal(o.save.portrait, null));
  // 표본 캐릭터에는 비어 있는 칸(상태 이상, 화폐, 상시 효과 등)도 채워서, 불러왔다 저장해도 그대로인지 본다
  const full = structuredClone(clean.save), cn = await p.evaluate(() => CONDITIONS_DATA.map(c => c.name));
  Object.assign(full, { conditions: { [cn[0]]: 1, [cn[3]]: 2 }, customLores: [{ name: '시험 지식', rank: 2 }], formulas: ['rope'], containers: [{ id: 'c1', name: '배낭', items: [] }],
    currency: { ...full.currency, gp: 12, sp: 3, cp: 4, pp: 1 }, spellSlotsUsed: { 1: [true, false] }, bonusSpellSlots: { 2: 1 }, rituals: ['commune'], spellbookMarks: { shield: 1 },
    coreToggles: { 't:x': true }, coreChoices: { x: 'y' }, extraSpeeds: { swim: 10 }, innateSpellsUsed: { light: 1 }, divineFontUsed: 1, shieldRaised: true, tempSkillTrained: 'arcana', portrait: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' });
  const w = await load(full); t('채워 둔 칸이 불러왔다 저장해도 그대로다', () => { assert.deepEqual(log, []); const lost = Object.keys(full).filter(k => !['fields'].includes(k) && JSON.stringify(full[k]) !== JSON.stringify(w.save[k])).map(k => k + ': ' + JSON.stringify(full[k]).slice(0, 120) + ' → ' + (JSON.stringify(w.save[k]) || '').slice(0, 120)); assert.deepEqual(lost, []); });
  // 불러오다 오류가 나면 알리고 멈춘다. 조용히 넘기면 반쯤 불러온 화면이 자동 저장되어 원래 저장본을 덮는다
  const stop = await p.evaluate(async d => { const keep = _migrateDerivedSpellStoresToSlug; window._migrateDerivedSpellStoresToSlug = () => { throw new Error('시험용 오류'); }; let r = '그냥 지나감'; try { await _syncApply(structuredClone(d), { first: false }); } catch (e) { r = e.message; } window._migrateDerivedSpellStoresToSlug = keep; return r; }, base);
  t('불러오다 난 오류를 삼키지 않는다', () => assert.equal(stop, '시험용 오류'));
} finally { await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); }
console.log(`옛 저장본 ${ok}개 통과`); process.exit(0);
