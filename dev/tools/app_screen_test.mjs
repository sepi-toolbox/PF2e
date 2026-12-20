// 화면에 나온 수치 ⇔ 정답지(Foundry 수치). 실제 index.html 을 창 없는 크롬으로 열어 표본 저장본을 불러오고, 화면 칸을 읽는다.
//   계산 코어 대조(core_test.mjs)는 코어만 본다. 이 시험은 "화면이 코어 값을 그대로 보여 주는지"를 본다.
// 사용(dev 폴더에서): sh tools/oracle/serve.zsh 로 서빙한 뒤
//   node tools/app_screen_test.mjs [--id fighter-05] [--legacy] [--rows] [--answers]
//   --legacy   계산 코어를 끄고(?core=0) 옛 계산으로 표시한 화면을 잰다 (비교용)
//   --answers  앱이 묻지 않는 선택에 Foundry 쪽 답을 넣는다 (state.coreChoices)
import fs from 'fs'; import path from 'path';
import { launch, openPage, HERE } from './oracle/lib.mjs';
import { compare, summarize, printSummary, applyExceptions } from './oracle/compare.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : (process.argv[i + 1] || true); };
const only = arg('--id'), legacy = process.argv.includes('--legacy'), withAnswers = process.argv.includes('--answers');
const G = path.join(HERE, 'golden');
const EXC = JSON.parse(fs.readFileSync(path.join(HERE, 'exceptions.json'), 'utf8')).exceptions;
const files = fs.readdirSync(G).filter(x => x.endsWith('.json') && (!only || only === true || x.startsWith(only))).sort();

const b = await launch(); const { p, log } = await openPage(b, legacy ? '?core=0' : '');
const read = async (save, answers) => p.evaluate(async (save, answers) => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  if (typeof _resetSheetForSwitch === 'function') _resetSheetForSwitch();   // 앞 캐릭터의 잔상 제거(앱이 시트를 바꿀 때 하는 것과 같다)
  loadData(JSON.parse(JSON.stringify(save)));
  await sleep(120);
  state.conditions = {};                       // 표본 저장본에 남은 빈사·무의식(옛 버그)을 걷는다
  if (answers) state.coreChoices = answers;
  try { buildConditions(); } catch (e) {}
  recalcAll(); await sleep(60); recalcAll();
  const el = id => document.getElementById(id);
  const num = id => { const e = el(id); if (!e) return null; const t = (e.tagName === 'INPUT' || e.tagName === 'SELECT') ? e.value : e.textContent; const n = parseInt(String(t).replace('+', ''), 10); return Number.isFinite(n) ? n : null; };
  const rk = id => { const e = el(id); return e ? (parseInt(e.value || 0, 10) || 0) / 2 : 0; };
  const s = { hp: num('hp-max'), ac: num('val-ac'), fort: num('val-fort'), ref: num('val-ref'), will: num('val-will'), perception: num('val-perc'), classDC: num('val-classdc'), speed: num('speed-display') };
  s.abilities = {}; ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(a => { s.abilities[a] = num('mod-' + a); });
  s.skills = {}; s.skillRanks = {};
  SKILLS.filter(x => !x.isLore).forEach(x => { s.skills[x.id] = num('sk-val-' + x.id); s.skillRanks[x.id] = rk('sk-prof-' + x.id); });
  s.ranks = { fort: rk('prof-fort'), ref: rk('prof-ref'), will: rk('prof-will'), perception: rk('prof-perc'), classDC: rk('prof-classdc'), spellcasting: rk('prof-spatk'),
    attacks: { simple: rk('prof-weapon-simple'), martial: rk('prof-weapon-martial'), advanced: rk('prof-weapon-advanced'), unarmed: rk('prof-weapon-unarmed') },
    defenses: { light: rk('prof-armor-light'), medium: rk('prof-armor-medium'), heavy: rk('prof-armor-heavy'), unarmored: rk('prof-armor-unarmored') } };
  s.casting = (typeof getClassSpellData === 'function' && getClassSpellData()) ? [{ dc: num('spell-dc-val'), atk: num('spell-atk-val'), slots: {} }] : [];
  s.strikes = {}; (state.weapons || []).forEach(w => { const slug = w._dbData && w._dbData.id; if (!slug) return; let hit = null, dmg = null; try { hit = calcWeaponHit(w); } catch (e) {} try { dmg = calcWeaponDamage(w).str; } catch (e) {} s.strikes[slug] = { mod: hit, dmg }; });
  s.lores = Array.from(document.querySelectorAll('#lore-list .skill-row')).map(r => ({ rank: 'UTEML'.indexOf(r.querySelector('.prof-rank-badge').textContent.trim()), mod: parseInt(r.querySelector('.skill-total').textContent.replace('+', ''), 10), name: r.querySelector('.skill-name').textContent.trim() }));
  s.sensesText = (el('char-senses') || {}).textContent || ''; s.bulk = (el('bulk-total') || {}).textContent; s.size = (el('char-size') || {}).textContent;
  s.core = (typeof PFBridge !== 'undefined') ? { on: PFBridge.enabled, has: !!PFBridge.sheet, err: PFBridge.error, unanswered: PFBridge.sheet ? PFBridge.sheet.ledger.unanswered.map(u => u.item + '.' + u.flag) : [] } : null;
  return s;
}, save, answers);

const all = [], keyCount = {}; let coreOff = 0; const t0 = Date.now();
for (const f of files) {
  const g = JSON.parse(fs.readFileSync(path.join(G, f), 'utf8'));
  let answers = null;
  if (withAnswers) { answers = {}; for (const c of (g.foundry.choices || [])) { const i = c.indexOf('='); try { answers[c.slice(0, i)] = JSON.parse(c.slice(i + 1)); } catch (e) {} } }
  let s; try { s = await read(g.save, answers); } catch (e) { console.log('오류', g.id, String(e.message).slice(0, 300)); all.push({ id: g.id, rows: compare({}, g.foundry.stats) }); continue; }
  if (!legacy && !(s.core && s.core.has)) { coreOff++; console.log('  ⚠', g.id, '계산 코어가 돌지 않음', s.core && s.core.err ? String(s.core.err).slice(0, 300) : ''); }
  // 주문 슬롯·감각·언어 등은 코어 대조가 본다. 여기서는 화면 칸으로 읽을 수 있는 항목만.
  s.casting.forEach(c => { c.slots = g.app.casting[0] ? g.app.casting[0].slots : {}; });
  let rows = compare(s, g.foundry.stats);
  // 지식: 등급:수정치 묶음
  const want = Object.values(g.foundry.stats.lores || {}).map(x => x.rank + ':' + x.mod).sort().join(','), got = s.lores.map(x => x.rank + ':' + x.mod).sort().join(',');
  rows.push({ group: '지식', key: 'lores', got, want, ok: got === want });
  rows = applyExceptions(g.id, rows, EXC); all.push({ id: g.id, rows });
  for (const r of rows) if (!r.ok) { const k = r.key.replace(/^(skill|skillRank|strike|dmg)\..*/, '$1.*'); (keyCount[k] = keyCount[k] || []).push(g.id); if (only && only !== true || process.argv.includes('--rows')) console.log(' ✘', g.id, r.key, JSON.stringify(r.got), '→', JSON.stringify(r.want)); }
  if (only && only !== true) console.log(JSON.stringify(s.core), s.sensesText, '| 부피', s.bulk, '| 크기', s.size, '| 지식', JSON.stringify(s.lores));
}
await b.close();
const sum = summarize(all); printSummary(sum, (legacy ? '옛 계산 화면' : '화면(계산 코어)') + ' ⇔ Foundry' + (withAnswers ? ' · 선택 답 넣음' : ''));
console.log('  걸린 시간', Math.round((Date.now() - t0) / 1000) + 's ·', files.length, '개' + (coreOff ? ' · 코어 미동작 ' + coreOff : ''));
for (const [k, v] of Object.entries(keyCount).sort((a, c) => c[1].length - a[1].length)) console.log(' ', k, v.length, [...new Set(v)].slice(0, 8).join(' '));
if (log.length) console.log('페이지 오류:', [...new Set(log)].slice(0, 8).join('\n  '));
process.exit(sum.bad || coreOff ? 1 : 0);
