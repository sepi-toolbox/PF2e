// 이름이 바뀐 재주·행동 등의 한글 이름을 아이콘 표(icon_map.json)와 영어 전환 표(locale.json)에 맞춘다. dev 폴더에서 실행.
import fs from 'fs';
const K = { feats: 'feat', actions: 'action', spells: 'spell', heritages: 'heritage', ancestries: 'ancestry', equipment: 'equipment' };
const ri = fs.readFileSync('data/icon_map.json', 'utf8'), im = JSON.parse(ri); let rl = fs.readFileSync('data/locale.json', 'utf8'), a = 0, b = 0;
for (const c in K) for (const d of JSON.parse(fs.readFileSync(`data/store/${c}.json`, 'utf8'))) {
  const m = im[K[c]]; if (!m || !d.name_ko || !d.name_en) continue; const v = m[d.system?.slug] || m[d.name_en.toLowerCase()];
  if (v && !m[d.name_ko]) { m[d.name_ko] = v; a++; }
  if (c === 'feats') rl = rl.replace(new RegExp('"([^"\\n]*?) \\(' + d.name_en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\)": "' + d.name_en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"', 'g'), (t, o) => { if (o === d.name_ko) return t; b++; return `"${d.name_ko} (${d.name_en})": "${d.name_en}"`; });
}
JSON.parse(rl); const ind = [null, 1, 2].find(i => JSON.stringify(im, null, i).length && ri.startsWith(JSON.stringify(im, null, i).slice(0, 20)));
fs.writeFileSync('data/icon_map.json', JSON.stringify(im, null, ind) + (ri.endsWith('\n') ? '\n' : '')); fs.writeFileSync('data/locale.json', rl); console.log('아이콘 이름', a, '영어 전환', b);
