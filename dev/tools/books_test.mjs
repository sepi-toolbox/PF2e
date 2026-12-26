// GM 로비 「공개할 책」 — 열고 닫기, 플레이어 목록, 이미 고른 캐릭터 보존.
// 사용(dev 폴더에서): sh tools/oracle/serve.zsh 뒤  node tools/books_test.mjs toggle|session|world|classes|subclass [스크린샷 폴더]   (따로, 동시에 돌려도 된다)
import { assert, write, launch, sleep, seed, charData, openSheet, act, calm, test, finish } from './sheet_sync_lib.mjs';
import fs from 'fs';
const part = process.argv[2] || 'toggle', SHOT = process.argv[3], OWNER = { uid: 'D11melTRb6VFObMbKvkP4t3Flgv2', displayName: 'GM', email: 'g@test' }, DOC = 'data_overrides/books_S1', P = 'users/P1/characters/slot1';
const GG = 'Pathfinder Guns & Gears', ALL = JSON.parse(fs.readFileSync('data/derived/books.json', 'utf8')).rows.filter(b => b.g !== 'core').map(b => b.t);
setTimeout(() => { console.log('시간 초과'); process.exitCode = 1; finish(bs); }, 110000).unref();
const bs = await Promise.all([launch(), launch()]), shot = (s, n) => SHOT ? s.page.screenshot({ path: `${SHOT}/${n}.png` }) : 0;
const has = (s, k) => s.page.evaluate(k => PF2eClass.classList().some(c => c.id === k), k);
const build = (s, cls, sub, lv) => act(s, (cls, sub, lv) => {
  const c = PF2eClass.getClassLegacy(cls); state.selectedClass = c; state.selectedSubclass = null; state.boosts.cls = null; applyClassDefaults(c);
  document.getElementById('f-level').value = String(lv);
  const subs = SUBCLASS_DB.filter(x => x.class_id === cls), pick = sub ? subs.find(x => x.id === sub) : subs[0]; if (pick) state.selectedSubclass = pick;
  applyClassFeatures(c); recalcAll(); renderGrowthPlan(); try { renderSpells(); } catch (e) {} save();
  return { subs: subs.length, sub: pick && pick.id };
}, cls, sub || null, lv || 1);
const look = s => s.page.evaluate(() => { const c = PFBridge.current(), d = collectData(); return { cls: d.selectedClass, sub: d.selectedSubclass, name: state.selectedClass && state.selectedClass.name, hp: c && c.hp && (c.hp.value ?? c.hp.max.value ?? c.hp.max), text: document.getElementById('app-layout').innerText, un: c && c.ledger ? c.ledger.unresolved.length : -1, unl: c && c.ledger ? c.ledger.unresolved.map(x => x.key + ':' + (x.ref || x.item)).join(', ') : '', ask: c && c.choices ? c.choices.map(x => x.label || x.prompt || x.flag).join(', ') : '', feats: Object.keys(d.feats || {}).length }; });
const ses = (id, code, players) => seed('sessions/' + id, { gmUid: OWNER.uid, joinCode: code, name: '세션 ' + id, createdAt: { __ts: true }, players: players || {} });
const inS1 = () => { ses('S1', 'AAAAAA', { P1: { displayName: '플레이어', slotId: 'slot1' } }); seed(P, { sessionId: 'S1' }); };
const ready = s => s.page.waitForFunction(() => { try { return catalogsReady() && CharSync.isOpen(); } catch (e) { return false; } }, { timeout: 40000 });
const reload = async (s, fn) => { await Promise.all([s.page.waitForNavigation({ timeout: 20000 }), fn()]); await ready(s); };
try {
  if (part === 'session') {      // 세션마다 다른 책: S1 = 총과 톱니, S2 = 코어만, S3 = 사이킥이 든 책
    const DA = ALL.find(t => /Dark Archive/.test(t)); ses('S1', 'AAAAAA'); ses('S2', 'BBBBBB'); ses('S3', 'CCCCCC'); seed(DOC, { open: [GG] }); seed('data_overrides/books_S3', { open: [DA] });
    const PL = await openSheet(bs[0], { uid: 'P1', displayName: '플레이어', email: 'p@test' }, ''), join = async code => { await PL.page.evaluate(c => joinSession(c), code); await sleep(300); };
    const cls = async () => [await has(PL, 'gunslinger'), await has(PL, 'psychic'), await has(PL, 'fighter')];
    await test('세션 밖에서는 코어만', async () => assert.deepEqual(await cls(), [false, false, true]));
    await test('책을 연 세션에 들어가면 그 책이 바로 보인다', async () => { await join('AAAAAA'); await reload(PL, () => PL.page.evaluate(() => { selectSlotForSession('slot1'); })); assert.deepEqual(await cls(), [true, false, true]); assert.equal(await PL.page.evaluate(() => _currentSession && _currentSession.id), 'S1'); });
    let before, saved;
    await test('건슬링거를 만든다', async () => { await build(PL, 'gunslinger', null, 5); await calm([PL]); before = await look(PL); assert.equal(charData(P).selectedClass, 'gunslinger'); saved = JSON.stringify(charData(P)); });
    await test('나가면 코어만 남고 캐릭터는 그대로', async () => { await reload(PL, () => PL.page.evaluate(() => { leaveSession(); })); await calm([PL]); assert.deepEqual(await cls(), [false, false, true]); const a = await look(PL); assert.deepEqual([a.cls, a.sub, a.hp, a.feats], [before.cls, before.sub, before.hp, before.feats]); assert.equal(JSON.stringify(charData(P)), saved); });
    await test('코어만 쓰는 세션은 새로 읽지 않고 들어간다', async () => { await PL.page.evaluate(() => { window.__same = 1; }); await join('BBBBBB'); await PL.page.evaluate(() => selectSlotForSession('slot1')); await sleep(2500); assert.equal(await PL.page.evaluate(() => window.__same), 1); assert.deepEqual(await cls(), [false, false, true]); });
    await test('다른 세션의 책이 바뀌어도 알림이 없다', async () => { write(DOC, 'set', { open: [] }); await sleep(800); assert.equal(await PL.page.$('#books-notice'), null); });
    await test('GM이 연 시트는 그 세션의 책을 쓴다', async () => { seed('users/P3/characters/slot1', { sessionId: 'S3' }); ses('S3', 'CCCCCC', { P3: { displayName: '셋', slotId: 'slot1' } }); const G = await openSheet(bs[1], OWNER, '?gmsession=S3'); assert.deepEqual([await has(G, 'gunslinger'), await has(G, 'psychic')], [false, true]); assert.deepEqual(G.errors, []); await G.page.close(); });
    await test('다른 기기에서 열어도(기억이 없어도) 그 세션의 책이 보인다', async () => { const c = await bs[1].createBrowserContext(); seed(DOC, { open: [GG] }); seed('users/P4/characters/slot1', { sessionId: 'S1' }); ses('S1', 'AAAAAA', { P4: { displayName: '넷', slotId: 'slot1' } }); const X = await openSheet(c, { uid: 'P4', displayName: '넷', email: 'x' }, ''); await X.page.waitForFunction(() => { try { return PF2eClass.classList().some(c => c.id === 'gunslinger') && CharSync.isOpen(); } catch (e) { return false; } }, { timeout: 25000 }); assert.deepEqual(X.errors, []); });
    await test('화면 오류 없음', async () => assert.deepEqual(PL.errors, []));
  } else if (part === 'world') {      // 디앤디 모드: 이름·서술만 바뀌고 수치와 저장본은 그대로
    inS1(); const PL = await openSheet(bs[0], { uid: 'P1', displayName: '플레이어', email: 'p@test' }, ''); await sleep(500);
    const lists = () => PL.page.evaluate(() => ({ deities: PF2eDeity.deityList().map(d => d.name_ko), anc: PF2eAnc.ancestryList().map(a => a.name), her: PF2eAnc.heritageList().map(h => h.name_ko), fey: getLanguageKo('fey'), feat: (getFeat('catfolk-lore') || {}).name || getFeat('catfolk-lore').name_ko, text: PF2eAnc.getAncestryLegacy('gnome').desc, muse: (SUBCLASS_DB.find(x => x.id === 'muse-maestro') || {}).desc || '' }));
    const swap = async w => { write(DOC, 'set', { world: w }, { merge: true }); await PL.page.waitForSelector('#books-notice', { timeout: 6000 }); await reload(PL, () => PL.page.click('#books-notice button')); await calm([PL]); };
    const nums = () => PL.page.evaluate(() => { const c = PFBridge.current(); return JSON.stringify([c.stats, c.hp, c.casting.map(x => [x.ability, x.dc, x.attack]), c.attacks && c.attacks.length]); });
    const off = await lists();
    await test('꺼져 있으면 패스파인더 신격과 혈통', async () => { assert.ok(off.deities.includes('사렌래') && !off.deities.includes('라샌더')); assert.ok(off.anc.includes('캣포크') && off.anc.includes('텐구')); assert.equal(off.fey, '실반어'); });
    await test('패스파인더 신을 섬기는 클레릭(캣포크)을 만든다', async () => { await build(PL, 'cleric', null, 5); await act(PL, () => { state.selectedAncestry = PF2eAnc.getAncestryLegacy('catfolk'); state.selectedHeritage = PF2eAnc.getHeritageLegacy('nephilim'); state.deity = 'sarenrae'; state.divineFont = 'heal'; state.languages = ['common', 'fey', 'petran']; const f = getFeat('catfolk-lore'); state.feats.ancestry.push({ id: f.id, name: `${f.name_ko || f.name} (${f.name_en || f.en})`, level: 1 }); recalcAll(); save(); }); await calm([PL]); });
    const s0 = JSON.stringify(charData(P)), n0 = await nums();
    await test('켜면 디앤디 신 50명, 혈통 이름이 바뀌고 셋은 빠진다', async () => { await swap('dnd'); const l = await lists(); assert.equal(l.deities.length, 50); assert.ok(l.deities.includes('라샌더') && !l.deities.includes('사렌래')); assert.ok(l.anc.includes('타박시') && l.anc.includes('리저드포크')); for (const x of ['캣포크', '콜로', '텐구', '트립키']) assert.ok(!l.anc.includes(x), x); assert.ok(l.her.includes('티플링·아시마르') && l.her.includes('하프엘프') && !l.her.some(h => /콜로|텐구|트립키/.test(h))); assert.equal(l.fey, '삼림어'); assert.match(l.text, /페이와일드/); assert.match(l.muse, /슈운/); });
    await test('이미 고른 신은 그대로, 수치와 저장본도 그대로', async () => { assert.equal(await nums(), n0); assert.equal(JSON.stringify(charData(P)), s0); assert.equal(await PL.page.evaluate(() => _getDeity(state.deity).name_ko), '사렌래'); await shot(PL, 'dnd-on'); const vis = await PL.page.evaluate(() => { switchTab('feats'); return document.getElementById('app-layout').innerText; }); assert.ok(!/캣포크|네피림/.test(vis), (vis.match(/.{0,30}(캣포크|네피림).{0,20}/g) || []).join(' / ')); });
    await test('라샌더를 고르면 빌려 온 신과 수치가 같다', async () => { const same = await act(PL, () => { const a = _getDeity('fr-lathander'), b = _getDeity('tlehar'); return [a, b].map(d => JSON.stringify([d.weapon, d.skill, d.domains, d.altDomains, d.font, d.spells_slug, d.sanctification])); }); assert.equal(same[0], same[1]); await act(PL, () => { state.deity = 'fr-lathander'; recalcAll(); renderGrowthPlan(); save(); }); await calm([PL]); assert.equal(charData(P).deity, 'fr-lathander'); });
    await test('신격 고르는 창', async () => { await PL.page.evaluate(() => openDeityPicker()); await sleep(700); const t = await PL.page.evaluate(() => { const r = document.querySelector('#modal-options .opt-row[data-id="fr-kelemvor"]'); if (r) r.click(); return document.getElementById('modal-overlay').innerText; }); assert.match(t, /켈렘버/); assert.doesNotMatch(t, /파라스마|사렌래/); await sleep(500); await shot(PL, 'dnd-pick'); await PL.page.evaluate(() => closeModal()); });
    await test('신이 내리는 주문과 선호 무기는 책이 닫혀 있어도 고를 수 있다', async () => { const r = await act(PL, () => { const keep = state.deity, out = []; for (const d of PF2eDeity.deityList()) { state.deity = d.id; const sp = new Set(_allSpells().map(s => s.id)), eq = PF2eEquip.list({ type: 'weapon' }).map(w => w.slug); for (const s of Object.values(_getDeity(d.id).spells_slug || {})) if (!sp.has(s)) out.push(d.name_ko + ':' + s); const w = deityWeaponSlug(); if (PF2eData.ref('equipment', w) && !eq.includes(w)) out.push(d.name_ko + ':' + w); if (/^[a-z-]+$/.test(weaponRefHtml(w))) out.push(d.name_ko + ' 이름 ' + w); } state.deity = keep; const ids = _allSpells().map(s => s.id); if (new Set(ids).size !== ids.length) out.push('중복'); return out; }); assert.deepEqual(r, []); });
    const n1 = await nums(), s1 = JSON.stringify(charData(P));
    await test('끄면 목록이 돌아오고 디앤디 신을 고른 캐릭터는 그대로', async () => { await swap(''); const l = await lists(); assert.deepEqual(l, off); assert.equal(await PL.page.evaluate(() => _getDeity(state.deity).name_ko), '라샌더'); assert.equal(await nums(), n1); assert.equal(JSON.stringify(charData(P)), s1); });
    await test('화면 오류 없음', async () => assert.deepEqual(PL.errors, []));
  } else if (part === 'toggle') {
    inS1();
    const [PL, GM] = await Promise.all([openSheet(bs[0], { uid: 'P1', displayName: '플레이어', email: 'p@test' }, ''), openSheet(bs[1], OWNER, '', { width: 390, height: 844, isMobile: true, hasTouch: true }, 'Books.html?s=S1')]);
    await GM.page.waitForSelector('.bk', { timeout: 10000 });
    await test('처음에는 코어 6권만, 코어는 끌 수 없다', async () => { assert.equal(await has(PL, 'gunslinger'), false); assert.equal(await has(PL, 'fighter'), true); assert.deepEqual(await GM.page.$$eval('.bk.fix input', l => l.map(e => e.checked && e.disabled)), Array(6).fill(true)); await shot(GM, 'books'); });
    await test('클래스 이름으로 책을 찾는다', async () => { await GM.page.type('#bk-q', '건슬링거'); assert.deepEqual(await GM.page.$$eval('.bk input', l => l.map(e => e.dataset.t)), [GG]); });
    await test('적용을 눌러야 바뀌고, 시트에 알림이 뜬다', async () => { await GM.page.click('.bk input'); await sleep(300); assert.equal(await PL.page.$('#books-notice'), null); await shot(GM, 'books-pick'); await GM.page.click('#bk-save'); await PL.page.waitForSelector('#books-notice', { timeout: 5000 }); await shot(PL, 'notice'); });
    await test('적용하면 플레이어 목록에 건슬링거가 생긴다', async () => { await Promise.all([PL.page.waitForNavigation({ timeout: 15000 }), PL.page.click('#books-notice button')]); await PL.page.waitForFunction(() => { try { return catalogsReady() && CharSync.isOpen(); } catch (e) { return false; } }, { timeout: 40000 }); assert.equal(await has(PL, 'gunslinger'), true); });
    let before;
    await test('건슬링거를 만들어 저장한다', async () => { const r = await build(PL, 'gunslinger', null, 5); assert.ok(r.subs >= 5, '하위 ' + r.subs); await act(PL, () => { state.equip.push(Object.assign({}, PF2eEquip.getEquipLegacy('flintlock-pistol'), { name: '플린트록 권총', qty: 1, _type: 'weapon' })); renderEquip(); save(); }); await calm([PL]); before = await look(PL); assert.equal(charData(P).selectedClass, 'gunslinger'); await shot(PL, 'gunslinger'); });
    await test('책을 닫아도 그 캐릭터는 그대로, 새 목록에서는 빠진다', async () => {
      await GM.page.click('.bk input'); await GM.page.click('#bk-save'); await PL.page.waitForSelector('#books-notice', { timeout: 5000 }); const saved = JSON.stringify(charData(P));
      await Promise.all([PL.page.waitForNavigation({ timeout: 15000 }), PL.page.click('#books-notice button')]); await PL.page.waitForFunction(() => { try { return catalogsReady() && CharSync.isOpen(); } catch (e) { return false; } }, { timeout: 40000 }); await calm([PL]);
      const a = await look(PL); assert.equal(await has(PL, 'gunslinger'), false); assert.deepEqual({ ...a, text: 0 }, { ...before, text: 0 }); assert.equal(a.text, before.text); assert.equal(JSON.stringify(charData(P)), saved);
    });
    await test('화면 오류 없음', async () => { assert.deepEqual([PL.errors, GM.errors], [[], []]); });
    await test('소유자가 아니면 설정 화면이 열리지 않는다', async () => { const X = await openSheet(bs[1], { uid: 'P1', displayName: 'x', email: 'x' }, '', null, 'Books.html?s=S1'); await sleep(500); assert.equal(await X.page.$eval('#bk', e => e.hidden), true); });
  } else {
    inS1(); seed(DOC, { open: ALL }); const PL = await openSheet(bs[0], { uid: 'P1', displayName: '플레이어', email: 'p@test' }, '');
    await PL.page.waitForFunction(() => { try { return PF2eClass.classList().some(c => c.id === 'magus') && catalogsReady() && CharSync.isOpen(); } catch (e) { return false; } }, { timeout: 30000 });   // 처음 여는 기기라 세션의 책으로 한 번 새로 읽는다
    if (part === 'classes') for (const k of ['guardian', 'inventor', 'animist', 'magus', 'psychic', 'commander', 'kineticist', 'thaumaturge', 'summoner', 'gunslinger', 'exemplar']) await test('추가 클래스 ' + k, async () => {
      const r = await build(PL, k, null, 5), a = await look(PL); const sp = await PL.page.evaluate(() => { const c = PFBridge.current(); return '슬롯 ' + JSON.stringify((CLASS_SPELL_TABLE[state.selectedClass.id] || {})[5] || null); });
      console.log('   ', a.name, 'hp', JSON.stringify(a.hp), '하위', r.subs, r.sub, '못 찾음', a.unl, sp, '| 묻는 선택', a.ask); assert.equal(a.cls, k); assert.ok(a.hp >= 38, 'hp ' + a.hp); if (k === 'magus') assert.equal(await PL.page.evaluate(() => PFBridge.current().casting.find(c => c.source === 'class').ability), 'int'); if (k === 'psychic') { assert.deepEqual(await PL.page.evaluate(() => getEffectiveClassKeyAttrs()), ['int', 'cha']); assert.equal(await act(PL, () => { state.boosts.cls = 'cha'; recalcAll(); return PFBridge.current().casting.find(c => c.source === 'class').ability; }), 'cha'); } if (['animist', 'magus'].includes(k)) { await PL.page.evaluate(() => switchTab('spells')); await sleep(400); await shot(PL, 'sp_' + k); } });
    else for (const [k, s] of [['sorcerer', 'bloodline-phoenix'], ['wizard', 'school-of-gates'], ['witch', 'baba-yaga'], ['oracle', 'time'], ['druid', 'flame-order'], ['barbarian', 'elemental-instinct']]) await test('코어 클래스 + 다른 책 하위 ' + k + '/' + s, async () => { const r = await build(PL, k, s, 5), a = await look(PL); assert.equal(r.sub, s); assert.equal(a.sub, s); assert.ok(a.hp > 30, 'hp ' + a.hp); });
    await test('화면 오류 없음', async () => assert.deepEqual(PL.errors, []));
  }
} catch (e) { console.log('멈춤', e.stack.slice(0, 700)); process.exitCode = 1; }
await finish(bs);
