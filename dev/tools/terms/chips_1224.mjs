// 특성 칩 이름 바로잡기 (2026-12-24) — 칩 용어집과 특성 표(TRAIT_DB)를 본문에서 쓰는 말에 맞춘다.
//   aura 아우라→오라(본문 632 대 1), consecration 헌신→봉헌(dedication과 겹침), bravado 허세→브라바도(본문 19곳),
//   cobbled 코볼트→급조(kobold와 겹친 오역), repeating 리피팅→연발
//   node tools/terms/chips_1224.mjs [--write]
import fs from 'fs';
const ROOT = new URL('../../', import.meta.url).pathname; const W = process.argv.includes('--write');
const FIX = { aura: '오라', consecration: '봉헌', bravado: '브라바도', cobbled: '급조', repeating: '연발' };
let n = 0;
{ const f = ROOT + 'data/store/_glossary.json'; let s = fs.readFileSync(f, 'utf8');
  for (const [k, v] of Object.entries(FIX)) s = s.replace(new RegExp(`(\\n  "${k}": )"([^"]*)"`), (m, a, old) => { if (old !== v) n++; return `${a}"${v}"`; });
  JSON.parse(s); if (W) fs.writeFileSync(f, s); }
{ const f = ROOT + 'data/creatures/_glossary.ko.json'; const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [k, v] of Object.entries(FIX)) if (j.trait[k] && j.trait[k] !== v) { j.trait[k] = v; n++; }
  if (W) fs.writeFileSync(f, JSON.stringify(j)); }
{ const f = ROOT + 'cs_data.js'; let s = fs.readFileSync(f, 'utf8');
  for (const [k, v] of Object.entries(FIX)) s = s.replace(new RegExp(`("id": "${k}",\\n    "name_ko": )"([^"]*)"`), (m, a, old) => { if (old !== v) n++; return `${a}"${v}"`; });
  // (옛 「역장」 항목은 새 force 항목과 겹쳐 지움)
  if (W) fs.writeFileSync(f, s); }
// 수치·유형이 붙은 칩(thrown-20 등)은 바탕 특성 이름 + 값으로: 「던지기 20피트.」→「투척 20피트」, 「범위 10피트」→「도달 10피트」
{ const f = ROOT + 'data/store/_glossary.json'; const j = JSON.parse(fs.readFileSync(f, 'utf8')); const g = j.traits;
  const DT = { acid: '산성', cold: '냉기', electricity: '전기', fire: '화염', force: '역장', mental: '정신', poison: '독', sonic: '음파', spirit: '영혼', vitality: '활력', void: '공허', b: 'B', p: 'P', s: 'S' };
  const ft = v => Number(v).toLocaleString('en-US') + '피트';
  for (const k of Object.keys(g)) { let m, v = null;
    if ((m = k.match(/^(reach|thrown|volley|splash|scatter)-(\d+)$/))) v = g[m[1]] + ' ' + ft(m[2]);
    else if ((m = k.match(/^deadly-(\d+)-d(\d+)$/))) v = g.deadly + ' ' + m[1] + 'd' + m[2];
    else if ((m = k.match(/^additive-(\d+)$/))) v = g.additive + ' ' + m[1];
    else if ((m = k.match(/^integrated-1d-6-([bps])$/))) v = g.integrated + ' 1d6 ' + m[1].toUpperCase();
    else if (k === 'integrated-1d-6-sversatile-p') v = g.integrated + ' 1d6 S(' + g.versatile + ' P)';
    else if ((m = k.match(/^versatile-([a-z]+)$/)) && DT[m[1]]) v = g.versatile + ' ' + DT[m[1]];
    if (v && g[k] !== v) { g[k] = v; n++; } }
  if (W) fs.writeFileSync(f, JSON.stringify(j, null, 1) + (fs.readFileSync(f, 'utf8').endsWith('\n') ? '\n' : '')); }
console.log(`고친 곳 ${n}`);
