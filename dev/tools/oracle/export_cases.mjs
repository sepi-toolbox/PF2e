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
  { name: 'C-sorcerer', id: 'sorcerer-05', heritage: 'wellspring-gnome', swap: { a1: 'first-world-magic' }, picks: { 'wellspring-gnome': [0, 2] } },
  { name: 'D-druid', id: 'druid-10', swap: { a9: 'bark-and-tendril' }, picks: {} },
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
      recalcAll(); await wait(200); const steps = [];
      for (const item in cs.picks) for (const want of cs.picks[item]) {
        const S = PFBridge.current(); const c = S.choices.find(c => c.value == null && c.item === item); if (!c) { steps.push(item + ': 물을 것이 없음'); continue; }
        const o = PFCore.optionsFor(S, c.index) || []; const i = typeof want === 'number' ? want : o.findIndex(x => x.slug === want);
        steps.push(item + ' · ' + c.prompt + ' → ' + (o[i] ? o[i].label : '없음(' + want + ')')); if (o[i]) { _onCoreChoice(c.index, i); await wait(250); }
      }
      recalcAll(); await wait(200);
      const out = PFExport.build();
      return { steps, json: out.json, warn: out.warnings, innate: (state.spells.innate || []).map(x => [x.name, x.tradition, x.type, x.uses, x.rank].join(':')) };
    }, g.save, cs);
    if (r.err) { console.log(cs.name, r.err); continue; }
    r.json.build.name = cs.name;
    fs.writeFileSync(path.join(OUT, cs.name + '.json'), JSON.stringify(r.json));
    const B = r.json.build;
    console.log('##', cs.name, '·', r.steps.join(' | '));
    console.log('   feats:', B.feats.filter(f => f[2] === 'Awarded Feat' || f.length < 7 || /Natural|Paragon|Shield Block|Sap Life|First World/.test(f[0])).map(f => JSON.stringify(f)).join(' '));
    console.log('   casters:', B.spellCasters.map(c => `${c.name}[${c.magicTradition}/${c.spellcastingType}/${c.ability}/p${c.proficiency}] ` + c.spells.map(s => s.spellLevel + ':' + s.list.join(',')).join(' ')).join(' ‖ '));
    console.log('   specials:', B.specials.join(', '), '· innate:', r.innate.join(' | '));
    if (r.warn.length) console.log('   경고:', r.warn.join(' / '));
  }
  if (log.length) console.log('LOG', log.slice(0, 8).join(' | '));
} finally { await b.close(); }
