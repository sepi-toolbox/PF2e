// 새 계산 코어 ⇔ 정답지(Foundry 수치) 대조. dev 폴더에서: node tools/core_test.mjs [--id cleric-05] [--keys] [--base]
//   --id <id>  한 캐릭터의 틀린 값과 근거를 자세히
//   --keys     틀린 값을 항목별로 세어 보여 줌
//   --base     기준선과 같은 항목만(확장 항목 제외)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
import { compare, summarize, printSummary, applyExceptions } from './oracle/compare.mjs';
const require = createRequire(import.meta.url); const HERE = path.dirname(fileURLToPath(import.meta.url));
const PF = require('../cs_pf2e.js'), PFDoc = require('../core/pf_doc.js'), PFCore = require('../core/pf_core.js');
const G = path.join(HERE, 'oracle/golden'); const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : (process.argv[i + 1] || true); };
const only = arg('--id'), ext = !process.argv.includes('--base');
const EXC = process.argv.includes('--strict') ? [] : JSON.parse(fs.readFileSync(path.join(HERE, 'oracle/exceptions.json'), 'utf8')).exceptions;

// 정답지 → 코어 입력 문서. 옛 저장본을 변환하고, 앱이 묻지 않던 선택은 Foundry 쪽에서 쓰인 답을 넣는다.
export function docOf(g) {
  const doc = PFDoc.fromLegacy(g.save);
  doc.play.conditions = {};   // 표본 저장본에는 옛 앱 버그로 붙은 빈사·무의식이 남아 있다. Foundry 쪽은 상태 이상 없이 쟀다.
  for (const c of (g.foundry.choices || [])) { const i = c.indexOf('='); const slug = c.slice(0, i); let sel; try { sel = JSON.parse(c.slice(i + 1)); } catch (e) { continue; } const o = doc.build.choices[slug] = doc.build.choices[slug] || {}; for (const k in sel) if (sel[k] != null && o[k] == null) o[k] = sel[k]; }
  return doc;
}
const files = fs.readdirSync(G).filter(x => x.endsWith('.json') && (!only || only === true || x.startsWith(only))).sort();
const all = [], keyCount = {}, ledger = { unsupported: {}, unresolved: {}, unanswered: {} }; let errors = 0;
const t0 = Date.now();
for (const f of files) {
  const g = JSON.parse(fs.readFileSync(path.join(G, f), 'utf8'));
  let sheet, vals;
  try { sheet = PFCore.derive(docOf(g)); vals = PFCore.flat(sheet); vals.casting.forEach(c => { c.slots = g.app.casting[0] ? g.app.casting[0].slots : {}; }); }
  catch (e) { errors++; console.log('오류', g.id, e.stack.split('\n').slice(0, 4).join(' | ')); all.push({ id: g.id, rows: compare({}, g.foundry.stats, { extended: ext }) }); continue; }
  const rows = applyExceptions(g.id, compare(vals, g.foundry.stats, { extended: ext }), EXC); all.push({ id: g.id, rows });
  for (const r of rows) if (!r.ok) { const k = r.key.replace(/^(skill|skillRank)\..*/, '$1.*').replace(/^(strike|dmg)\..*/, '$1.*'); (keyCount[k] = keyCount[k] || []).push(g.id); }
  for (const kind in ledger) for (const x of sheet.ledger[kind]) { const k = (x.key || '') + ' ' + (x.item || '') + ' ' + (x.why || x.ref || x.flag || ''); ledger[kind][k] = (ledger[kind][k] || 0) + 1; }
  if (only && only !== true) {
    for (const r of rows) if (!r.ok) console.log(' ✘', r.key, JSON.stringify(r.got), '→', JSON.stringify(r.want));
    if (process.argv.includes('--why')) { const k = arg('--why'); const st = sheet.skills[k] || sheet.saves[k] || sheet[k] || sheet.strikes.find(s => s.slug === k) || sheet.speeds[k]; console.log(JSON.stringify(st, null, 1)); }
    if (process.argv.includes('--items')) { console.log(sheet.items.map(i => i.type + ':' + i.slug).sort().join(' ')); console.log('F:', g.foundry.items.join(' ')); }
    if (process.argv.includes('--ledger')) console.log(JSON.stringify(sheet.ledger, null, 1).slice(0, 6000));
    if (process.argv.includes('--foundry')) console.log(JSON.stringify(g.foundry.stats.breakdown), JSON.stringify(g.foundry.choices), JSON.stringify(g.foundry.prompts));
  }
}
const s = summarize(all); printSummary(s, '계산 코어 ⇔ Foundry' + (ext ? ' (확장 항목 포함)' : ' (기준선 항목)'));
console.log('  걸린 시간', Date.now() - t0, 'ms ·', files.length, '개 · 오류', errors);
if (process.argv.includes('--keys') || !only) { console.log('== 틀린 항목 =='); for (const [k, v] of Object.entries(keyCount).sort((a, b) => b[1].length - a[1].length)) console.log(' ', k, v.length, [...new Set(v)].slice(0, 8).join(' ')); }
if (process.argv.includes('--ledger') && !only) for (const kind in ledger) { console.log('== ' + kind + ' =='); for (const [k, v] of Object.entries(ledger[kind]).sort((a, b) => b[1] - a[1]).slice(0, 60)) console.log(' ', v, k); }
process.exitCode = s.ok === s.total && !errors ? 0 : 1;
