// range increment = 「사거리 증분」으로 통일 (2026-12-24)
//   화면·용어 풀이·특성 설명은 이미 「사거리 증분」. 설명문에 섞여 있던 거리 증가/사거리 증가(량·치·분·폭)를 맞춘다.
//   영어 원문에 "range increment"가 있는 항목만 고친다. node tools/terms/range_increment_1224.mjs [--write]
import fs from 'fs';
const ROOT = new URL('../../', import.meta.url).pathname; const W = process.argv.includes('--write');
const J = { '가': '이', '는': '은', '를': '을', '와': '과', '로': '으로' };
let n = 0, items = 0; const samples = [];
for (const c of ['spells', 'feats', 'actions', 'equipment', 'heritages', 'backgrounds', 'ancestries', 'classes', 'effects']) {
  const f = `${ROOT}data/store/${c}.json`; const raw = fs.readFileSync(f, 'utf8'); const all = JSON.parse(raw); let out = raw, touched = 0;
  for (const r of all) {
    const en = String(r._desc_en || r.system?.description?.value || ''); const ko = r._desc_ko; if (!ko || !/range increment/i.test(en)) continue;
    const neu = ko.replace(/(이동 |도약 |주문 )?((?:사정|사)?거리 증가(량|치|분|폭)?)(가|는|를|와|로)?(?!합|하|시|됩|된|되|했|한|할)/g, (m, pre, word, suf, josa) => {
      if (pre) return m;
      const vowelEnd = !suf || suf === '치'; n++;
      const j = josa ? (vowelEnd ? J[josa] : josa) : '';
      const to = '사거리 증분' + j; if (samples.length < 400) samples.push(m + ' → ' + to); return to;
    });
    const neu2 = neu.replace(/사거리 증분 (단위|구간)/g, '사거리 증분');
    if (neu2 !== ko) { const a = JSON.stringify(ko).slice(1, -1), b = JSON.stringify(neu2).slice(1, -1); if (!out.includes(a)) { if (out.includes(b)) { touched++; items++; continue; } throw new Error('원문 못 찾음 ' + r.name_en); } out = out.split(a).join(b); touched++; items++; }
  }
  if (touched) { JSON.parse(out); if (W) fs.writeFileSync(f, out); console.log((W ? '씀 ' : '시험 ') + c + ' ' + touched + '개 항목'); }
}
const cnt = {}; for (const s of samples) cnt[s] = (cnt[s] || 0) + 1;
console.log(`${items}개 항목 · ${n}곳`); console.log(Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(x => x[1] + ' ' + x[0]).join('\n'));
