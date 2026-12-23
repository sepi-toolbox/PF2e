// 이름을 바꾸기 전의 한글 이름을 모아 「옛 이름으로도 찾기」 표를 만든다 → data/derived/old_names.json
//   12-22(v0.385 용어 확정판)과 12-23(설명문 재번역) 때 이름이 많이 바뀌어 옛 이름으로는 검색이 안 됐다.
//   열쇠 = 영어 이름(소문자), 값 = 지금 이름과 다른 옛 한글 이름들(' | '로 이음). 보이는 이름은 바꾸지 않는다.
//   node tools/derive/old_names.mjs      (git 기록에서 읽는다 — 기준 커밋은 아래 BEFORE)
import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { fileURLToPath } from 'url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BEFORE = ['8cbd592', '2127620', 'ffe43db', 'd2d1eef'];   // v0.383(용어 확정판 앞) · v0.385(재번역 앞) · v0.415(12-24 이름 다시 보기 앞) · v0.416(주문시전 복원 앞)
const CATS = ['spells', 'feats', 'equipment', 'actions', 'heritages', 'backgrounds', 'conditions'];
const A = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/derived/allowed_content.json'), 'utf8')); const books = new Set(A.allowed_books);
const allowed = (cat, r) => books.has(r.system?.publication?.title) || (A.rescue?.[cat] || []).includes(r.name_en);
const out = {}; let n = 0;
for (const cat of CATS) {
  const now = JSON.parse(fs.readFileSync(path.join(ROOT, `data/store/${cat}.json`), 'utf8'));
  const cur = new Map(now.filter(r => allowed(cat, r)).map(r => [r._id, r]));
  for (const c of BEFORE) {
    let old; try { old = JSON.parse(execSync(`git show ${c}:dev/data/store/${cat}.json`, { cwd: ROOT, maxBuffer: 1 << 30 }).toString()); } catch (e) { continue; }
    for (const o of old) {
      const r = cur.get(o._id); if (!r || !o.name_ko || !r.name_en || o.name_ko === r.name_ko || o.name_ko === r.name_en) continue;
      const k = r.name_en.toLowerCase(); const set = (out[k] = out[k] || []);
      if (!set.includes(o.name_ko)) { set.push(o.name_ko); n++; }
    }
  }
}
const flat = {}; for (const k of Object.keys(out).sort()) flat[k] = out[k].join(' | ');
fs.writeFileSync(path.join(ROOT, 'data/derived/old_names.json'), JSON.stringify(flat) + '\n');
console.log(Object.keys(flat).length + '개 항목, 옛 이름 ' + n + '개');
