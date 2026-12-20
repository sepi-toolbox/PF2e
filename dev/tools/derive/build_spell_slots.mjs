#!/usr/bin/env node
/* build_spell_slots.mjs — 클래스별 하루 주문 슬롯 표 (data/derived/spell_slots.json).
 *   규칙서의 「○○ Spells per Day」 표는 원본 데이터에 표로 들어 있지 않다. 대신 클래스의 주문 시전 특성 본문에
 *   1레벨 슬롯 수가 적혀 있다("you can prepare two 1st-rank spells" / "you can cast up to three 1st-rank spells").
 *   완전 시전자의 표는 그 수 하나로 정해진다:
 *     · 새 랭크는 홀수 레벨(2r-1)에 열리고 그때 first 개, 다음 레벨부터 first+1 개
 *     · 10랭크 슬롯은 19레벨에 1개(클래스의 19레벨 특성), 더 늘지 않는다
 *     · 캔트립 5개
 *   덤 슬롯: 위저드 학파의 교육과정이 있는 랭크마다 +1 (교육과정이 없는 학파는 없음) — data/derived/subclasses.json 의 curriculum 에서.
 *   실행: cd dev && node tools/derive/build_spell_slots.mjs
 */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const DEV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); const require = createRequire(import.meta.url);
const PF = require(path.join(DEV, 'cs_pf2e.js')); const PFDoc = require(path.join(DEV, 'core/pf_doc.js'));
const NUM = { one: 1, two: 2, three: 3, four: 4 };
const text = d => String(d._desc_en || (d.system.description && d.system.description.value) || '').replace(/<[^>]+>/g, ' ').replace(/@\w+\[[^\]]*\](\{([^}]*)\})?/g, '$2').replace(/\s+/g, ' ');
const rules = [], rows = [];
for (const cls of PF.all('classes')) {
  const slug = cls.system.slug; if (!cls.system.spellcasting) continue;
  // 클래스가 1레벨에 주는 특성 가운데 이름에 spellcasting 이 든 것(바드는 occult-spellcasting)
  let f = null;
  for (const it of Object.values(cls.system.items || {})) { const d = it && it.uuid ? PF.getByUuid(it.uuid) : null; if (d && it.level === 1 && /spellcasting/.test(d.system.slug || '')) { f = d; break; } }
  if (!f) f = PF.ref('feats', slug + '-spellcasting');
  if (!f) { console.log('건너뜀(주문 시전 특성 없음):', slug); continue; }
  const t = text(f); const m = t.match(/[^.]*\b(?:prepare|cast)(?: up to)? (one|two|three|four) 1st-rank spells?[^.]*\./i);
  if (!m) { console.log('건너뜀(1레벨 슬롯 문장 없음):', slug); continue; }
  const first = NUM[m[1].toLowerCase()];
  rules.push({ class: slug, first, cantrips: 5, tenth_at: 19, source: m[0].trim().slice(0, 240) });
  for (let lv = 1; lv <= 20; lv++) {
    const row = { class: slug, level: lv, cantrips: 5 };
    for (let r = 1; r <= 9; r++) row['r' + r] = lv < 2 * r - 1 ? 0 : (lv === 2 * r - 1 ? first : first + 1);
    row.r10 = lv >= 19 ? 1 : 0;
    rows.push(row);
  }
}
// 덤 슬롯: 교육과정이 있는 학파
const bonus = [];
try {
  const subs = JSON.parse(fs.readFileSync(path.join(DEV, 'data/derived/subclasses.json'), 'utf8')).rows || [];
  for (const s of subs) {
    const c = s.curriculum; if (!c || typeof c !== 'object') continue; let mx = 0;
    for (const k of Object.keys(c)) { const r = k === 'cantrip' ? 0 : parseInt(k, 10); if ((c[k] || []).length && r > mx) mx = r; }
    if (mx > 0) bonus.push({ subclass: s.id, slug: PFDoc.subclassSlug(s.id, s.class_id) || s.id, class: s.class_id, per_rank: 1, max_rank: mx, cantrips: (c.cantrip || []).length ? 1 : 0, kind: 'curriculum' });
  }
} catch (e) { console.log('subclasses.json 읽기 실패:', e.message); }
const out = { note: '클래스별 하루 주문 슬롯. tools/derive/build_spell_slots.mjs 가 클래스 주문 시전 특성의 본문(1레벨 슬롯 수)에서 만든다. 손으로 고치지 말 것.', rules, bonus, rows };
fs.writeFileSync(path.join(DEV, 'data/derived/spell_slots.json'), JSON.stringify(out, null, 1) + '\n');
console.log('클래스', rules.map(r => r.class + '=' + r.first).join(' '), '· 행', rows.length, '· 덤 슬롯', bonus.length);
