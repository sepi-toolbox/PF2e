// 재주·특성이 묻는 선택이 그 캐릭터의 혈통·클래스·신격에 맞는 후보를 내는지.
//   규칙서: Player Core 인간 혈통 재주 「타고난 야망」(자기 클래스의 1레벨 클래스 재주), 일반 재주 「조상의 파라곤」(1레벨 혈통 재주),
//           「문화적 적응력」(채택된 혈통 + 그 혈통의 1레벨 혈통 재주), 「채택된 혈통」(자기 혈통이 아닌 혈통).
// 사용: node tools/choice_test.mjs
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const C = require('../core/pf_core.js'); require('../cs_pf2e.js'); const PFDoc = require('../core/pf_doc.js'); const PF = require('../cs_pf2e.js');
const here = path.dirname(fileURLToPath(import.meta.url));
const load = id => { const g = JSON.parse(fs.readFileSync(path.join(here, 'oracle/golden', id + '.json'), 'utf8')); const d = PFDoc.fromLegacy(g.save); d.play.conditions = {}; return d; };
const feat = slug => PF.ref('feats', slug);
const traits = slug => { const d = feat(slug); return (d && d.system.traits && d.system.traits.value) || []; };
let ok = 0; const bad = [];
const check = (name, cond, detail) => { if (cond) ok++; else bad.push(name + (detail ? ' · ' + detail : '')); };
// 한 재주를 끼우고, 묻는 것을 차례로 답한다. picks = [후보 slug 또는 값, …]
function run(id, slug, picks, legacyChoice) {
  const doc = load(id); const f = { slot: 'test-1', level: 1, slug }; if (legacyChoice) f.choice = legacyChoice; doc.build.feats.push(f);
  let S = C.derive(doc); const seen = [];
  for (const want of (picks || [])) {
    const mine = new Set([slug]); for (let k = 0; k < 4; k++) for (const i of S.items) if (i.grantedBy && mine.has(i.grantedBy)) mine.add(i.slug);   // 그 재주와 그 재주가 준 것들
    const c = S.choices.find(c => c.value == null && !seen.includes(c.key + c.flag) && mine.has(c.item));
    if (!c) break; seen.push(c.key + c.flag);
    const o = C.optionsFor(S, c.index) || []; const hit = o.find(x => x.slug === want || x.value === want);
    if (!hit) return { S, options: o, miss: want };
    (doc.build.choices[c.key] = doc.build.choices[c.key] || {})[c.flag] = hit.value; S = C.derive(doc);
  }
  return { S, doc };
}
const optsOf = (S, slug) => { const c = S.choices.find(c => c.item === slug); return c ? (C.optionsFor(S, c.index) || []) : []; };
const has = (S, slug, by) => S.items.some(i => i.slug === slug && (!by || i.grantedBy === by));

// 타고난 야망: 파이터 → 파이터 1레벨 클래스 재주만
{ const { S } = run('fighter-05', 'natural-ambition'); const o = optsOf(S, 'natural-ambition');
  check('타고난 야망(파이터): 후보가 있다', o.length >= 5, '후보 ' + o.length);
  check('타고난 야망(파이터): 모두 파이터 1레벨 클래스 재주', o.every(x => x.level === 1 && traits(x.slug).includes('fighter')), o.filter(x => !traits(x.slug).includes('fighter')).map(x => x.slug).join(','));
  const r = run('fighter-05', 'natural-ambition', ['reactive-shield']);
  check('타고난 야망: 고른 재주를 받는다', !r.miss && has(r.S, 'reactive-shield', 'natural-ambition')); }
{ const { S } = run('wizard-05', 'natural-ambition'); const o = optsOf(S, 'natural-ambition');
  check('타고난 야망(위저드): 모두 위저드 재주', o.length >= 3 && o.every(x => traits(x.slug).includes('wizard')), '후보 ' + o.length); }
// 옛 앱이 재주 이름 하나로 적어 둔 답("한글 (English)")도 같은 재주로 읽는다
{ const { S } = run('fighter-05', 'natural-ambition', [], '반응 방패 (Reactive Shield)');
  check('타고난 야망: 옛 저장의 이름 답을 읽는다', has(S, 'reactive-shield', 'natural-ambition')); }
// 조상의 파라곤: 인간 → 인간 1레벨 혈통 재주
{ const { S } = run('fighter-05', 'ancestral-paragon'); const o = optsOf(S, 'ancestral-paragon');
  check('조상의 파라곤(인간): 후보가 있다', o.length >= 5, '후보 ' + o.length);
  check('조상의 파라곤(인간): 모두 인간 1레벨 혈통 재주', o.every(x => x.level === 1 && traits(x.slug).includes('human')), o.filter(x => !traits(x.slug).includes('human')).map(x => x.slug).join(','));
  const r = run('fighter-05', 'ancestral-paragon', ['haughty-obstinacy']);
  check('조상의 파라곤: 고른 재주를 받는다', !r.miss && has(r.S, 'haughty-obstinacy', 'ancestral-paragon')); }
// 채택된 혈통: 자기 혈통은 후보에 없다 → 고르면 그 혈통으로도 친다
{ const { S } = run('fighter-05', 'adopted-ancestry'); const o = optsOf(S, 'adopted-ancestry');
  check('채택된 혈통: 자기 혈통은 빠진다', o.length >= 5 && !o.some(x => x.slug === 'human'), '후보 ' + o.length);
  const r = run('fighter-05', 'adopted-ancestry', ['dwarf']); const a = r.S._A.system.details.ancestry;
  check('채택된 혈통: 고른 혈통이 적힌다', a.adopted === 'dwarf' && a.countsAs.includes('dwarf'), JSON.stringify(a)); }
// 문화적 적응력: 채택된 혈통을 고른 뒤 그 혈통의 1레벨 재주
{ const r0 = run('fighter-05', 'cultural-adaptability'); const a0 = r0.S._A.system.details.ancestry;
  check('문화적 적응력: 고르기 전에는 채택된 혈통이 비어 있다', a0.adopted == null && a0.countsAs.join() === 'human', JSON.stringify(a0));
  const r = run('fighter-05', 'cultural-adaptability', ['dwarf']); const o = optsOf(r.S, 'cultural-adaptability');
  check('문화적 적응력: 채택한 혈통의 1레벨 재주가 후보', o.length >= 3 && o.every(x => x.level === 1 && traits(x.slug).includes('dwarf')), '후보 ' + o.length);
  const r2 = run('fighter-05', 'cultural-adaptability', ['dwarf', 'dwarven-lore']);
  check('문화적 적응력: 고른 재주를 받는다', !r2.miss && has(r2.S, 'dwarven-lore', 'cultural-adaptability'), r2.miss || ''); }
// 챔피언의 헌신 주문: 영혼의 방패, 또는 신격의 신성한 원천에 따른 주문(치유 → 안수치료, 위해 → 공허의 손길). Player Core 2 「Devotion Spells」
for (const [deity, yes, no] of [['sarenrae', 'lay-on-hands', 'touch-of-the-void'], ['urgathoa', 'touch-of-the-void', 'lay-on-hands']]) {
  const doc = load('champion-05'); doc.build.deity = deity; for (const k in doc.build.choices) if (/devotion-spells/.test(k)) delete doc.build.choices[k].focusSpell;
  const S = C.derive(doc); const o = optsOf(S, 'devotion-spells').map(x => x.slug);
  check('헌신 주문(' + deity + '): 원천에 맞는 주문만', o.includes('shields-of-the-spirit') && o.includes(yes) && !o.includes(no), o.join(','));
}

// 주문을 골라 선천 주문으로 받는 혈통 재주 (Player Core 「Otherworldly Magic」「First World Magic」「Otherworldly Acumen」)
{ const spell = slug => PF.ref('spells', slug); const st = slug => { const d = spell(slug); return d ? d.system : null; };
  for (const [slug, trad] of [['otherworldly-magic', 'arcane'], ['first-world-magic', 'primal']]) {
    const { S } = run('fighter-05', slug); const o = optsOf(S, slug);
    check(slug + ': 그 전통의 캔트립만 후보', o.length >= 10 && o.every(x => { const y = st(x.slug); return y && y.traits.value.includes('cantrip') && (y.traits.traditions || []).includes(trad); }), '후보 ' + o.length);
    const pick = trad === 'arcane' ? 'shield' : 'tangle-vine'; const r = run('fighter-05', slug, [pick]); const g = r.S && (r.S.grantedInnate || []).find(x => x.source === slug);
    check(slug + ': 고른 캔트립을 ' + trad + ' 선천 주문(제한 없음)으로 받는다', !r.miss && g && g.slug === pick && g.tradition === trad && g.uses === 'at-will', r.miss ? '후보에 없음 ' + r.miss : JSON.stringify(g)); }
  const { S } = run('fighter-10', 'otherworldly-acumen'); const o = optsOf(S, 'otherworldly-acumen');
  check('초월적 통찰력: 비전 2랭크 흔한 주문만 후보', o.length >= 10 && o.every(x => { const y = st(x.slug); return y && y.level.value === 2 && !y.traits.value.includes('cantrip') && (y.traits.traditions || []).includes('arcane') && (y.traits.rarity || 'common') === 'common'; }), '후보 ' + o.length);
  const r = run('fighter-10', 'otherworldly-acumen', ['invisibility']); const g = r.S && (r.S.grantedInnate || []).find(x => x.source === 'otherworldly-acumen');
  check('초월적 통찰력: 고른 주문을 하루 1회 비전 선천 주문으로 받는다', !r.miss && g && g.slug === 'invisibility' && g.tradition === 'arcane' && g.uses === '1/day' && g.rank === 2, r.miss ? '후보에 없음 ' + r.miss : JSON.stringify(g)); }

// 몽크의 기 주문: 신성 주문인지 오컬트 주문인지 정한다 (Player Core 2 몽크 「Qi Spells」). 집중 주문 항목의 전통에 적힌다.
{ const doc = load('monk-05'); doc.build.feats = doc.build.feats.filter(f => f.slug !== 'qi-spells'); doc.build.feats.push({ slot: 'test-1', level: 1, slug: 'qi-spells' });
  let S = C.derive(doc); { const cs = S.choices.find(c => c.item === 'qi-spells' && c.flag === 'focusSpell'); (doc.build.choices[cs.key] = doc.build.choices[cs.key] || {}).focusSpell = C.optionsFor(S, cs.index)[0].value; S = C.derive(doc); }   // 기 주문부터 하나 고른다
  const c = S.choices.find(c => c.item === 'qi-spells' && c.flag === 'focusTradition'); const o = c ? (C.optionsFor(S, c.index) || []) : [];
  check('기 주문: 전통 후보는 신성·오컬트', o.map(x => x.value).join() === 'divine,occult', o.map(x => x.value).join());
  const f0 = S.casting.find(x => x.source === 'focus'); check('기 주문: 고르기 전에는 전통이 비어 있다', !!f0 && f0.tradition == null, JSON.stringify(f0 && f0.tradition));
  if (c) { (doc.build.choices[c.key] = doc.build.choices[c.key] || {}).focusTradition = 'occult'; S = C.derive(doc); }
  const f1 = S.casting.find(x => x.source === 'focus'); check('기 주문: 고른 전통이 집중 주문 항목에 적힌다', !!f1 && f1.tradition === 'occult' && f1.dc === f0.dc && f1.atk === f0.atk, JSON.stringify(f1 && [f1.tradition, f1.dc, f0.dc])); }

console.log(`재주·특성이 묻는 선택의 후보: ${ok}/${ok + bad.length}`);
for (const b of bad) console.log('  ✘ ' + b);
process.exit(bad.length ? 1 : 0);
