// 책별로 무엇이 들어 있는지: data/derived/books.json (GM 로비 「공개할 책」 화면이 쓴다)
// 사용(dev 폴더에서): node tools/derive/build_books.mjs
import fs from 'fs';
const CORE = JSON.parse(fs.readFileSync('data/derived/allowed_content.json', 'utf8')).allowed_books, B = {};
const CATS = ['classes', 'ancestries', 'heritages', 'backgrounds', 'feats', 'spells', 'equipment', 'actions', 'deities'];
const RULE = /^Pathfinder (Advanced Player's Guide|Battlecry!|Book of the Dead|Core Rulebook|Dark Archive.*|Gamemastery Guide|Guns & Gears.*|Howl of the Wild|Rage of Elements|Secrets of Magic|Treasure Vault.*|War of Immortals)$/;
for (const c of CATS) for (const d of JSON.parse(fs.readFileSync(`data/store/${c}.json`, 'utf8'))) {
  const p = (d.system || {}).publication || {}; if (!p.title) continue;
  const b = B[p.title] ||= { t: p.title, g: CORE.includes(p.title) ? 'core' : RULE.test(p.title) ? 'rule' : /^Pathfinder Lost Omens /.test(p.title) ? 'omen' : 'etc', n: {}, old: 0, all: 0 };
  if (c === 'feats' && /classfeature|ancestryfeature/.test(d.system.category || '')) continue;   // 고르는 것만 센다
  b.n[c] = (b.n[c] || 0) + 1; b.all++; if (!p.remaster) b.old++;
  if (c === 'classes' || c === 'ancestries') (b[c] ||= []).push(d.name_ko || d.name);
}
// 모험: 마스터만 줄 수 있는 아이템. tools/derive/build_adventure.mjs 가 만든 자료
for (const f of fs.readdirSync('tools/derive/adventures')) { const a = JSON.parse(fs.readFileSync('tools/derive/adventures/' + f, 'utf8')), n = JSON.parse(fs.readFileSync('data/store/adventure_items.json', 'utf8')).filter(d => d.system.publication.title === a.title && !d._known).reduce((o, d) => { const k = d._cat || 'equipment'; o[k] = (o[k] || 0) + 1; return o; }, {}); if (n.equipment) B[a.title] = { t: a.title, ko: a.ko, g: 'adv', n, old: 0, all: Object.values(n).reduce((x, y) => x + y) }; }
const rows = Object.values(B).filter(b => b.all).map(({ old, ...b }) => ({ ...b, ...(old > b.all / 2 ? { old: 1 } : {}) })).sort((a, b) => a.g === 'core' && b.g === 'core' ? CORE.indexOf(a.t) - CORE.indexOf(b.t) : b.all - a.all);
fs.writeFileSync('data/derived/books.json', JSON.stringify({ note: '책별 수록 항목 수. tools/derive/build_books.mjs 로 만든다. 손으로 고치지 말 것.', rows }));
console.log(rows.length, '권', rows.filter(b => b.g === 'core').map(b => b.t).length, '코어', rows.filter(b => b.old).length, '리마스터 전');
