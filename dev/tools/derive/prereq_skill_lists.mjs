// 선행 조건 가운데 "expert in Arcana, Nature, Occultism, or Religion" 처럼 기술을 여럿 늘어놓은 문구를
// 서사(narrative) 행에서 기술 행으로 바꾼다. 「또는」은 같은 group(하나만 채우면 됨), 「그리고」는 다른 group.
// data/derived/prereqs.json 과 prereqs_db.js(PREREQ_STRUCT)를 함께 고친다. 여러 번 돌려도 결과가 같다.
//   node tools/derive/prereq_skill_lists.mjs [--dry]
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'); const DRY = process.argv.includes('--dry');
const SKILL = ['acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation', 'medicine', 'nature', 'occultism', 'performance', 'religion', 'society', 'stealth', 'survival', 'thievery'];
const RANK = { trained: 2, expert: 4, master: 6, legendary: 8 };
// 문구 전체가 「등급 in 기술, 기술, (or|and) 기술」 꼴일 때만 읽는다. 다른 말이 섞이면(depending on…, Lore, weapons) 건드리지 않는다.
export function parse(text) {
  const m = String(text).trim().match(/^(trained|expert|master|legendary) in (.+)$/i); if (!m) return null;
  const body = m[2].trim(); const isAnd = /\band\b/i.test(body), isOr = /\bor\b/i.test(body);
  if (isAnd === isOr) return null;   // 둘 다 없으면 기술 하나(이미 처리됨), 둘 다 있으면 뜻이 갈린다
  const names = body.split(/\s*,\s*(?:or |and )?|\s+(?:or|and)\s+/i).map(x => x.trim().toLowerCase()).filter(Boolean);
  if (names.length < 2 || !names.every(n => SKILL.includes(n))) return null;
  return { rank: RANK[m[1].toLowerCase()], skills: names, mode: isAnd ? 'and' : 'or' };
}
const pj = path.join(ROOT, 'data/derived/prereqs.json'), pd = path.join(ROOT, 'prereqs_db.js');
const J = JSON.parse(fs.readFileSync(pj, 'utf8')); const db = fs.readFileSync(pd, 'utf8');
const mm = db.match(/^const PREREQ_STRUCT = (\{.*\});$/m); if (!mm) throw new Error('PREREQ_STRUCT 줄을 찾지 못함');
const S = JSON.parse(mm[1]); if (JSON.stringify(S) !== mm[1]) throw new Error('PREREQ_STRUCT 직렬화 꼴이 달라 그대로 다시 쓸 수 없음');
const out = []; const changed = [];
for (const r of J.rows) {
  const p = r.type === 'narrative' ? parse(r.src_text) : null;
  if (!p) { out.push(r); continue; }
  const maxG = Math.max(0, ...J.rows.filter(x => x.owner_slug === r.owner_slug).map(x => x.group), ...out.filter(x => x.owner_slug === r.owner_slug).map(x => x.group));
  p.skills.forEach((sk, i) => out.push({ owner_slug: r.owner_slug, owner_kind: r.owner_kind, group: p.mode === 'or' ? r.group : (i === 0 ? r.group : maxG + i), type: 'skill', target: sk, value: p.rank, src_text: r.src_text }));
  const conds = p.mode === 'or' ? [{ or: p.skills.map(sk => ({ skill: sk, rank: p.rank })) }] : p.skills.map(sk => ({ skill: sk, rank: p.rank }));
  S[r.owner_slug] = (S[r.owner_slug] || []).concat(conds);
  changed.push(r.owner_slug + '  ←  ' + r.src_text);
}
console.log(changed.length + '개 바꿈'); changed.forEach(x => console.log('  ' + x));
if (!DRY) {
  J.rows = out;
  // 머리말 숫자를 행에서 다시 센다
  const by = new Map(); for (const r of out) { if (!by.has(r.owner_slug)) by.set(r.owner_slug, []); by.get(r.owner_slug).push(r.type === 'narrative'); }
  let full = 0, part = 0, nar = 0; for (const v of by.values()) { if (v.every(x => !x)) full++; else if (v.every(x => x)) nar++; else part++; }
  J.note = J.note.replace(/조건보유 \d+ · 완전구조화 \d+ · 부분\(narrative혼재\) \d+ · 전부서사 \d+ · 총행 \d+\(narrative \d+\)/, `조건보유 ${by.size} · 완전구조화 ${full} · 부분(narrative혼재) ${part} · 전부서사 ${nar} · 총행 ${out.length}(narrative ${out.filter(r => r.type === 'narrative').length})`);
  const raw = fs.readFileSync(pj, 'utf8'); const indent = (raw.match(/\n( +)"note"/) || [, ' '])[1].length;
  const next = JSON.stringify(J, null, indent) + (raw.endsWith('\n') ? '\n' : '');
  if (next !== raw) fs.writeFileSync(pj, next);
  if (changed.length) fs.writeFileSync(pd, db.replace(mm[0], 'const PREREQ_STRUCT = ' + JSON.stringify(S) + ';'));
}
