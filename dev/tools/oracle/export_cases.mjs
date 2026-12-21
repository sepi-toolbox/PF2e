// 표본을 조금 바꿔(재주 바꾸기·유산 바꾸기·선택 답하기) 내보내기 파일을 만든다 → <작업 폴더>/export_cases/<name>.json
//   새 내보내기 항목(다른 재주의 선택으로 고른 재주, 선천 주문, 이름이 같은 재주)을 Foundry에 가져와 보기 위한 것. import_check.mjs 가 읽는다.
// 사용: node export_cases.mjs   (경우는 아래 CASES. 앱 파일 서버가 떠 있어야 한다: sh serve.zsh)
import fs from 'fs';
import path from 'path';
import { launch, openPage, HERE, WORK } from './lib.mjs';
const OUT = path.join(WORK, 'export_cases'); fs.mkdirSync(OUT, { recursive: true });
const CASES = [
  { name: 'A-fighter', id: 'fighter-05', swap: { a1: 'natural-ambition', g3: 'ancestral-paragon' }, picks: { 'natural-ambition': ['reactive-shield'], 'ancestral-paragon': ['haughty-obstinacy'] } },
  { name: 'B-cleric', id: 'cleric-05', swap: { g3: 'shield-block-feat', '2': 'sap-life-feat' }, picks: {} },
  { name: 'C-sorcerer', id: 'sorcerer-05', heritage: 'wellspring-gnome', swap: { a1: 'first-world-magic' }, picks: { 'wellspring-gnome': [0, 2], 'first-world-magic': ['tangle-vine'] } },
  { name: 'D-druid', id: 'druid-10', swap: { a1: 'otherworldly-magic', a9: 'bark-and-tendril' }, picks: { 'otherworldly-magic': ['shield'] } },
  { name: 'N-monk-qi', id: 'monk-05', swap: { '1': 'qi-spells' }, picks: { 'qi-spells': [0, 1] } },   // 기 주문 하나 + 전통(오컬트)
  // 사역마·제조법·보관 용기
  { name: 'E-witch', id: 'witch-05', swap: {}, picks: {}, run: `
      const it = (slug, q, extra) => { const d = PF2eEquip.getEquipLegacy(slug); return Object.assign({ name: d.name_ko || d.name, qty: q || 1, bulk: d.bulk || 0, _type: d.type === 'weapon' ? 'weapon' : (d.type === 'armor' ? 'armor' : 'gear'), _data: d }, extra || {}); };
      state.pets = [{ name: '모모', type: '사역마', isFamiliar: true, familiarAbilities: ['darkvision', 'flier', 'speech'].filter(id => FAMILIAR_ABILITIES.some(a => a.id === id)), maxAbilities: 3 }];
      if (typeof _syncFamiliarDerived === 'function') _syncFamiliarDerived(state.pets[0]);
      state.formulas = [{ name: it('alchemists-fire-lesser').name, level: 1 }, { name: it('healing-potion-minor').name, level: 1 }];
      state.equip.push(it('backpack'), it('rope'), it('healing-potion-minor', 2));
      state.containers = [{ name: it('backpack').name, items: [it('torch', 3), it('rations', 2), it('dagger')], ignoreBulk: false }, { name: '약초 주머니', items: [it('healers-toolkit')], ignoreBulk: false }];` },
  // 주문 시전 헌신(둘째 시전 항목)
  { name: 'L-wizard-cleric', id: 'wizard-05', swap: { '2': 'cleric-dedication', '4': 'basic-cleric-spellcasting' }, picks: {}, run: `
      const sp = id => { const d = PF2eSpell.getSpellLegacy(id); return { id, name: d.name_ko || d.name }; };
      state.extraCasters = { cleric: { cantrips: [sp('shield'), sp('divine-lance')], slots: { 1: [sp('heal')] }, used: {} } };` },
  { name: 'M-sorcerer-bard', id: 'sorcerer-10', swap: { '2': 'bard-dedication', '4': 'basic-bard-spellcasting' }, picks: {}, run: `
      const sp = id => { const d = PF2eSpell.getSpellLegacy(id); return { id, name: d.name_ko || d.name }; };
      state.extraCasters = { bard: { cantrips: [sp('shield'), sp('daze')], slots: { 1: [sp('soothe')], 2: [sp('invisibility')], 3: [sp('slow')] }, used: {} } };` },
  // 재주가 아닌 선택의 답: 묻는 것마다 첫 선택지로 답하고, 가져온 쪽의 답과 맞댄다(<이름>.expect.json)
  { name: 'F-fighter', id: 'fighter-10', swap: {}, picks: {}, pickAll: true },
  { name: 'G-monk', id: 'monk-15', swap: {}, picks: {}, pickAll: true },
  { name: 'H-barbarian', id: 'barbarian-05', swap: {}, picks: {}, pickAll: true },
  { name: 'I-champion', id: 'champion-05', swap: {}, picks: {}, pickAll: true },
  { name: 'J-rogue', id: 'rogue-10', swap: {}, picks: {}, pickAll: true },
  { name: 'K-wizard', id: 'wizard-05', swap: {}, picks: {}, pickAll: true },
  // 가져오기(Foundry → 앱) 시험용: 룬·방패·동전·언어·지식·가방 / 준비한 주문 / 아는 주문과 대표 주문
  { name: 'P-fighter-gear', id: 'fighter-10', swap: {}, picks: {}, run: `
      const it = (slug, q) => { const d = PF2eEquip.getEquipLegacy(slug); return { name: d.name_ko || d.name, qty: q || 1, bulk: typeof d.bulk === 'number' ? d.bulk : 0, _type: null, _data: d }; };
      const rune = id => { modalSelected = getRuneCatalog().find(x => x.id === id); _equipGiveMode = null; equipBrowseGive(); return state.equip.length - 1; };
      renderWeapons();
      ['weapon-potency-1', 'striking', 'flaming'].forEach(id => attachRune(rune(id), state.equip.findIndex(e => e._type === 'weapon')));
      ['armor-potency-1', 'resilient'].forEach(id => attachRune(rune(id), state.equip.findIndex(e => e._type === 'armor' && e._equipped)));
      state.equip.push(it('backpack'), it('healing-potion-minor', 3), it('rope'));
      state.containers = [{ name: it('backpack').name, items: [it('torch', 2), it('rations')], ignoreBulk: false }];
      state.languages = ['common', 'dwarven', 'draconic'];
      state.customLores = [{ name: '용병', rank: 2 }];
      document.getElementById('cur-gp').value = 37; document.getElementById('cur-sp').value = 4; document.getElementById('cur-pp').value = 1;` },
  { name: 'Q-wizard-prep', id: 'wizard-05', swap: {}, picks: {}, run: `
      state.preparedSpells = { cantrip: ['shield', 'detect-magic', 'light', 'electric-arc', 'prestidigitation'], 1: ['force-barrage', 'grease', 'fear'], 2: ['invisibility', 'dispel-magic'], 3: ['fireball', 'haste'] };` },
  { name: 'R-sorcerer-known', id: 'sorcerer-05', swap: {}, picks: {}, run: `
      state.preparedSpells = { cantrip: ['shield', 'detect-magic', 'light', 'telekinetic-projectile'], 1: ['fear', 'soothe', 'force-barrage'], 2: ['invisibility', 'dispel-magic'], 3: ['slow'] };
      state.signatureSpells = { 1: 'fear', 2: 'dispel-magic' };` },
  { name: 'S-cleric-prep', id: 'cleric-05', swap: {}, picks: {}, run: `
      state.preparedSpells = { cantrip: ['shield', 'divine-lance', 'light', 'guidance', 'stabilize'], 1: ['bless', 'command', 'heal'], 2: ['restoration', 'silence'], 3: ['holy-light'] };` },
];
const b = await launch();
try {
  const { p, log } = await openPage(b);
  for (const cs of CASES) {
    const g = JSON.parse(fs.readFileSync(path.join(HERE, 'golden', cs.id + '.json'), 'utf8'));
    const r = await p.evaluate(async (save, cs) => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      _resetSheetForSwitch(); loadData(JSON.parse(JSON.stringify(save))); await wait(250);
      if (cs.heritage) { state.selectedHeritage = PF2eAnc.getHeritageLegacy(cs.heritage); }
      for (const k in cs.swap) {
        const anc = k[0] === 'a', gen = k[0] === 'g', lv = (anc || gen) ? k.slice(1) : k, T = anc ? 'ancestry' : gen ? 'general' : 'class', GK = anc ? 'ancestryFeat' : gen ? 'generalFeat' : 'classFeat';
        const d = PF2eFeat.getFeatLegacy(cs.swap[k]); if (!d) return { err: 'no feat ' + cs.swap[k] };
        const i = state.feats[T].findIndex(f => f.level === +lv);
        const nm = /\(/.test(d.name || '') ? d.name : ((d.name_ko || d.name) + ' (' + (d.name_en || cs.swap[k]) + ')');
        const rec = { id: d.id || cs.swap[k], name: nm, level: +lv };
        if (i >= 0) state.feats[T][i] = rec; else state.feats[T].push(rec);
        (state.growth[lv] = state.growth[lv] || {})[GK] = nm;
      }
      if (cs.run) { try { (0, eval)('(function(){' + cs.run + '})()'); } catch (e) { return { err: 'run: ' + e.message }; } }
      recalcAll(); await wait(200); const steps = [];
      for (const item in cs.picks) for (const want of cs.picks[item]) {
        const S = PFBridge.current(); const c = S.choices.find(c => c.value == null && c.item === item); if (!c) { steps.push(item + ': 물을 것이 없음'); continue; }
        const o = PFCore.optionsFor(S, c.index) || []; const i = typeof want === 'number' ? want : o.findIndex(x => x.slug === want);
        steps.push(item + ' · ' + c.prompt + ' → ' + (o[i] ? o[i].label : '없음(' + want + ')')); if (o[i]) { _onCoreChoice(c.index, i); await wait(250); }
      }
      if (cs.pickAll) for (let n = 0; n < 30; n++) {
        const S = PFBridge.current(); const c = S.choices.find(c => c.value == null && !c.text && !(c._skip)); if (!c) break;
        const o = PFCore.optionsFor(S, c.index) || []; const k = c.key + '/' + c.flag; if (!o.length || (window.__tried || (window.__tried = {}))[k]) { window.__tried[k] = 1; const rest = S.choices.filter(x => x.value == null && !x.text && !window.__tried[x.key + '/' + x.flag]); if (!rest.length) break; const c2 = rest[0], o2 = PFCore.optionsFor(S, c2.index) || []; window.__tried[c2.key + '/' + c2.flag] = 1; if (o2.length) { steps.push(c2.item + '.' + c2.flag + ' → ' + o2[0].label); _onCoreChoice(c2.index, 0); await wait(200); } continue; }
        window.__tried[k] = 1; steps.push(c.item + '.' + c.flag + ' → ' + o[0].label); _onCoreChoice(c.index, 0); await wait(200);
      }
      window.__tried = null;
      recalcAll(); await wait(200);
      const expect = PFBridge.current().choices.filter(c => c.value != null && !c.text).map(c => ({ item: c.item, flag: c.flag, value: c.valueSlug || c.value, type: c.valueType || null }));
      const out = PFExport.build();
      return { steps, expect, json: out.json, warn: out.warnings, innate: (state.spells.innate || []).map(x => [x.name, x.tradition, x.type, x.uses, x.rank].join(':')) };
    }, g.save, cs);
    if (r.err) { console.log(cs.name, r.err); continue; }
    r.json.build.name = cs.name;
    fs.writeFileSync(path.join(OUT, cs.name + '.json'), JSON.stringify(r.json));
    fs.writeFileSync(path.join(OUT, cs.name + '.expect'), JSON.stringify(r.expect));
    const B = r.json.build;
    console.log('##', cs.name, '·', r.steps.join(' | '));
    console.log('   feats:', B.feats.filter(f => f[2] === 'Awarded Feat' || f.length < 7 || /Natural|Paragon|Shield Block|Sap Life|First World/.test(f[0])).map(f => JSON.stringify(f)).join(' '));
    console.log('   casters:', B.spellCasters.map(c => `${c.name}[${c.magicTradition}/${c.spellcastingType}/${c.ability}/p${c.proficiency}] ` + c.spells.map(s => s.spellLevel + ':' + s.list.join(',')).join(' ')).join(' ‖ '));
    console.log('   specials:', B.specials.join(', '), '· innate:', r.innate.join(' | '));
    if (B.familiars.length || B.formula.length || Object.keys(B.equipmentContainers).length) console.log('   사역마:', JSON.stringify(B.familiars), '· 제조법:', JSON.stringify(B.formula), '· 용기:', JSON.stringify(B.equipmentContainers), '· 장비:', JSON.stringify(B.equipment), '· 무기:', B.weapons.map(w => w.name).join(','));
    if (cs.pickAll) console.log('   답:', r.expect.map(e => e.item + '.' + e.flag + '=' + e.value).join(' '), '\n   고른 재주 줄:', B.feats.filter(f => f[1]).map(f => f[0] + '(' + f[1] + ')').join(', '));
    if (r.warn.length) console.log('   경고:', r.warn.join(' / '));
  }
  if (log.length) console.log('LOG', log.slice(0, 8).join(' | '));
} finally { await b.close(); }
