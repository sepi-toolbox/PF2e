// 규칙 대장: 보유 6권의 재주·클래스 특성·유산·장비를 하나씩 표본 캐릭터에 얹어 보고, 계산 코어가 그 규칙을 어떻게 다뤘는지 적는다.
//   → data/derived/rule_ledger.json  { note, summary, kinds:[{key, why, count, items[]}], unresolved:[…], items:{ <slug>: {…} } }
//   "처리하지 못한 규칙은 버리지 않고 남긴다"는 재설계 원칙의 장부다. 앱은 이 파일을 읽지 않는다(검토용).
//
//   분류
//     applied      수치·목록에 반영됨 (조건이 맞을 때 반영되는 것 포함)
//     conditional  조건부 보너스: 계산 내역 창에 켜고 끌 수 있게 나온다
//     rollTime     굴림 때만 뜻이 있는 것(성공 단계 조정, 주사위 메모 등): 시트 수치가 아니다
//     notSheet     시트와 상관없는 것(토큰 빛, 오라, 제작 항목 등)
//     unsupported  코어가 모르는 규칙 종류·경로  ← 줄여야 할 것
//     unresolved   가리키는 항목을 찾지 못함(6권 밖 항목, 답이 필요한 선택 등)  ← 살펴볼 것
//   선택이 있는 항목은 첫 후보로 답한 뒤에 센다(답하지 않으면 뒤따르는 규칙이 전부 "못 찾음"이 되어 버린다).
// 사용: node tools/build_ledger.mjs [--list] [--item <slug>]
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const DEV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const J = f => JSON.parse(fs.readFileSync(path.join(DEV, f), 'utf8'));
const C = require('../core/pf_core.js'); require('../cs_pf2e.js'); const PFDoc = require('../core/pf_doc.js');
const BOOKS = /^Pathfinder (Player Core|Player Core 2|GM Core|Monster Core|Monster Core 2|NPC Core)$/;
const SUP = J('data/derived/rule_supplements.json').rules || {};
const feats = J('data/store/feats.json'), heritages = J('data/store/heritages.json');
const CLASSES = ['alchemist', 'barbarian', 'bard', 'champion', 'cleric', 'druid', 'fighter', 'investigator', 'monk', 'oracle', 'ranger', 'rogue', 'sorcerer', 'swashbuckler', 'witch', 'wizard'];
const baseDoc = {}, baseLed = {};
const docFor = cls => {
  if (!baseDoc[cls]) { const g = J('tools/oracle/golden/' + cls + '-20.json'); const d = PFDoc.fromLegacy(g.save); d.play.conditions = {}; baseDoc[cls] = JSON.stringify(d); const S = C.derive(JSON.parse(baseDoc[cls])); baseLed[cls] = { applied: S.ledger.applied, notSheet: S.ledger.notSheet }; }
  return JSON.parse(baseDoc[cls]);
};
const only = (() => { const i = process.argv.indexOf('--item'); return i > 0 ? process.argv[i + 1] : null; })();
const items = {}, kinds = {}, unres = {}; const sum = { items: 0, withRules: 0, clean: 0, unsupported: 0, unresolved: 0, unanswered: 0, error: 0, rules: 0, applied: 0, conditional: 0, rollTime: 0, notSheet: 0, unsupportedRules: 0, unresolvedRules: 0 };
for (const x of feats.concat(heritages)) {
  if (!BOOKS.test((x.system.publication || {}).title || '')) continue;
  const slug = x.system.slug; if (!slug || (only && slug !== only)) continue;
  sum.items++;
  const nRules = ((x.system.rules || []).length) + ((SUP[slug] || []).length); if (!nRules) continue;
  sum.withRules++; sum.rules += nRules;
  const tr = (x.system.traits && x.system.traits.value) || []; const cls = CLASSES.find(c => tr.includes(c)) || 'fighter';
  const doc = docFor(cls); const mine = e => e.item === slug;
  if (x.type === 'heritage') doc.build.heritage = slug; else doc.build.feats.push({ slot: 'ledger', level: 1, slug });
  let S = null, err = null;
  try {
    S = C.derive(doc);
    for (let round = 0; round < 5; round++) {   // 선택은 첫 후보로 답한다
      const open = S.choices.filter(c => c.item === slug && c.value == null && !c.text); let any = false;
      for (const c of open) { const o = C.optionsFor(S, c.index) || []; if (!o.length) continue; (doc.build.choices[c.key] = doc.build.choices[c.key] || {})[c.flag] = o[0].value; any = true; }
      if (!any) break; S = C.derive(doc);
    }
  } catch (e) { err = String(e && e.message || e).slice(0, 160); }
  const rec = { name: x.name, type: x.type === 'heritage' ? 'heritage' : (x.system.category || 'feat'), level: (x.system.level || {}).value || 0, rules: nRules };
  if (err) { rec.error = err; sum.error++; items[slug] = rec; continue; }
  const L = S.ledger, b = baseLed[cls];
  rec.applied = Math.max(0, L.applied - b.applied); rec.notSheet = Math.max(0, L.notSheet - b.notSheet);
  rec.conditional = L.conditional.filter(mine).length; rec.rollTime = L.rollTime.filter(mine).length;
  const us = L.unsupported.filter(mine), ur = L.unresolved.filter(mine), ua = L.unanswered.filter(mine);
  if (us.length) { rec.unsupported = us.map(e => e.key + (e.why ? ' · ' + e.why : '')); sum.unsupported++; sum.unsupportedRules += us.length; for (const e of us) { const k = e.key + ' | ' + (e.why || ''); (kinds[k] = kinds[k] || { key: e.key, why: e.why || '', count: 0, items: [] }); kinds[k].count++; if (!kinds[k].items.includes(slug)) kinds[k].items.push(slug); } }
  if (ur.length) { rec.unresolved = ur.map(e => e.key + ' → ' + e.ref); sum.unresolved++; sum.unresolvedRules += ur.length; for (const e of ur) { const k = e.key; (unres[k] = unres[k] || { key: k, count: 0, items: [] }); unres[k].count++; if (!unres[k].items.includes(slug)) unres[k].items.push(slug); } }
  if (ua.length) { rec.unanswered = ua.map(e => e.flag); sum.unanswered++; }
  if (!us.length && !ur.length) sum.clean++;
  sum.applied += rec.applied; sum.conditional += rec.conditional; sum.rollTime += rec.rollTime; sum.notSheet += rec.notSheet;
  if (us.length || ur.length || ua.length || only) items[slug] = rec;
}
// 장비: 6권의 장비를 하나씩 착용(투자)하거나 들게 하고 같은 방식으로 적는다. 살펴볼 것이 남은 장비만 items 에 'equipment:<slug>' 로 남긴다.
const esum = { items: 0, withRules: 0, rules: 0, clean: 0, unsupported: 0, unresolved: 0, error: 0 };
if (!only) for (const x of J('data/store/equipment.json')) {
  if (!BOOKS.test((x.system.publication || {}).title || '')) continue;
  const slug = x.system.slug; if (!slug) continue; esum.items++;
  const n = (x.system.rules || []).length; if (!n) continue; esum.withRules++; esum.rules += n;
  const doc = docFor('fighter'); const held = x.type === 'weapon' || x.type === 'shield' || /held/.test((x.system.usage && x.system.usage.value) || '');
  doc.inventory.items.push({ slug, type: x.type, qty: 1, carry: held ? 'held' : 'worn', hands: held ? 1 : 0, invested: true });
  let S; try { S = C.derive(doc); } catch (e) { esum.error++; items['equipment:' + slug] = { name: x.name, type: x.type, error: String(e && e.message || e).slice(0, 160) }; continue; }
  const mine = e => e.item === slug, us = S.ledger.unsupported.filter(mine), ur = S.ledger.unresolved.filter(mine);
  if (us.length) esum.unsupported++; if (ur.length) esum.unresolved++; if (!us.length && !ur.length) { esum.clean++; continue; }
  items['equipment:' + slug] = { name: x.name, type: x.type, rules: n, unsupported: us.map(e => e.key + (e.why ? ' · ' + e.why : '')), unresolved: ur.map(e => e.key + ' → ' + e.ref) };
}
sum.equipment = esum;
const kindList = Object.values(kinds).sort((a, b) => b.count - a.count), unresList = Object.values(unres).sort((a, b) => b.count - a.count);
if (!only) fs.writeFileSync(path.join(DEV, 'data/derived/rule_ledger.json'), JSON.stringify({ note: '규칙 대장. tools/build_ledger.mjs 가 만든다. 앱은 읽지 않는다. items 에는 살펴볼 것이 남은 항목만 적는다.', summary: sum, kinds: kindList, unresolved: unresList, items: Object.fromEntries(Object.keys(items).sort().map(k => [k, items[k]])) }, null, 1) + '\n');
console.log(`6권 재주·특성·유산 ${sum.items}개 · 규칙이 있는 것 ${sum.withRules}개(규칙 ${sum.rules}개)`);
console.log(`  남김없이 다룬 항목 ${sum.clean} · 모르는 규칙이 있는 항목 ${sum.unsupported} · 가리키는 것을 못 찾은 항목 ${sum.unresolved} · 답할 후보가 없는 선택이 남은 항목 ${sum.unanswered} · 오류 ${sum.error}`);
console.log(`  규칙 수: 조건부 ${sum.conditional} · 굴림 때 ${sum.rollTime} · 모름 ${sum.unsupportedRules} · 못 찾음 ${sum.unresolvedRules}  (반영·시트 밖은 규칙 하나가 여러 번 세어질 수 있어 항목별 값만 참고)`);
if (!only) console.log(`6권 장비 ${esum.items}개 · 규칙이 있는 것 ${esum.withRules}개(규칙 ${esum.rules}개) · 남김없이 다룬 것 ${esum.clean} · 모르는 규칙 ${esum.unsupported} · 못 찾음 ${esum.unresolved} · 오류 ${esum.error}`);
if (process.argv.includes('--list') || only) {
  console.log('== 모르는 규칙'); for (const k of kindList) console.log('  ' + String(k.count).padStart(4), k.key.padEnd(22), (k.why || '').padEnd(40), k.items.slice(0, 5).join(', '));
  console.log('== 못 찾은 것'); for (const k of unresList) console.log('  ' + String(k.count).padStart(4), k.key.padEnd(22), k.items.slice(0, 6).join(', '));
  if (only) console.log(JSON.stringify(items[only], null, 1));
}
