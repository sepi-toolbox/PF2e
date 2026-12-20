// 저장소(data/store)의 기계 데이터를 설치된 PF2e 시스템 팩과 맞춘다. 번역(name_ko, _desc_ko)과 우리가 붙인 필드는 건드리지 않는다.
//   node tools/refresh_rules_from_foundry.mjs <pf2e 시스템의 packs 폴더> [--write]
// 맞추는 것: system 안의 모든 기계 필드(rules, subfeatures 포함). 빼는 것: description, publication, _migration, slug.
// --write 가 없으면 바뀔 것만 센다. 팩은 LevelDB 라서 그 Foundry 가 꺼져 있어야 한다(복사본을 쓴다).
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import os from 'os';
const r = createRequire(process.env.NODE_LIBS || path.join(os.homedir(), 'dungeonforge') + '/'); const { ClassicLevel } = r('classic-level');
const PACKS = process.argv[2]; const WRITE = process.argv.includes('--write'); if (!PACKS) { console.log('사용: node tools/refresh_rules_from_foundry.mjs <packs 폴더> [--write]'); process.exit(1); }
const STORE = path.join(path.dirname(new URL(import.meta.url).pathname), '../data/store');
const SKIP = new Set(['description', 'publication', '_migration', 'slug']);
const packCache = {};
async function pack(name) {
  if (packCache[name] !== undefined) return packCache[name];
  const dir = path.join(PACKS, name); if (!fs.existsSync(dir)) return (packCache[name] = null);
  const db = new ClassicLevel(dir, { valueEncoding: 'json' }); await db.open(); const m = new Map();
  for await (const [k, v] of db.iterator()) if (k.startsWith('!items!') && v && v._id) m.set(v._id, v);
  await db.close(); return (packCache[name] = m);
}
const stable = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)) ? Object.fromEntries(Object.keys(x).sort().map(key => [key, x[key]])) : x);
let total = 0; const byField = {};
for (const f of fs.readdirSync(STORE).filter(x => x.endsWith('.json') && !x.startsWith('_'))) {
  const file = path.join(STORE, f); const raw = fs.readFileSync(file, 'utf8'); const docs = JSON.parse(raw);
  const im = /^\[\n( +)/.exec(raw); const indent = im ? im[1].length : 0;   // 파일마다 쓰던 들여쓰기를 지킨다
  let changed = 0, missing = 0, nopack = 0;
  for (const d of docs) {
    const p = d._pack && await pack(d._pack); if (!p) { nopack++; continue; }
    const src = p.get(d._id); if (!src) { missing++; continue; }
    let ch = false;
    for (const k of Object.keys(src.system)) {   // 원본에 있는 필드만 맞춘다. 우리가 system 안에 붙인 필드(spells_slug 등)는 그대로 둔다
      if (SKIP.has(k)) continue;
      if (stable(src.system[k]) === stable(d.system[k])) continue;
      byField[k] = (byField[k] || 0) + 1; ch = true;
      if (WRITE) d.system[k] = src.system[k];
    }
    if (ch) { changed++; if (WRITE && src.system._migration) d.system._migration = src.system._migration; }
  }
  total += changed; console.log(f.padEnd(18), '문서', String(docs.length).padStart(5), '· 바뀜', String(changed).padStart(5), '· 팩에 없음', missing, '· 팩 폴더 없음', nopack);
  if (WRITE && changed) fs.writeFileSync(file, indent ? JSON.stringify(docs, null, indent) + (raw.endsWith('\n') ? '\n' : '') : JSON.stringify(docs));
}
console.log('바뀐 문서', total, WRITE ? '(저장함)' : '(세기만 함. 저장하려면 --write)');
console.log('필드별:', Object.entries(byField).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', '));
