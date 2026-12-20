#!/usr/bin/env node
/* build_spell_slots.mjs — 클래스별 하루 주문 슬롯 표 (data/derived/spell_slots.json).
 *   규칙서의 「○○ Spells per Day」 표는 원본 데이터에 표로 들어 있지 않다. 대신 클래스의 주문 시전 특성 본문에
 *   1레벨 슬롯 수가 적혀 있다("you can prepare two 1st-rank spells" / "you can cast up to three 1st-rank spells").
 *   완전 시전자의 표는 그 수 하나로 정해진다:
 *     · 새 랭크는 홀수 레벨(2r-1)에 열리고 그때 first 개, 다음 레벨부터 first+1 개
 *     · 10랭크 슬롯은 19레벨에 1개(클래스의 19레벨 특성), 더 늘지 않는다
 *     · 캔트립 5개
 *   덤 슬롯: 위저드 학파의 교육과정이 있는 랭크마다 +1 (교육과정이 없는 학파는 없음) — data/derived/subclasses.json 의 curriculum 에서.
 *   그 밖에 주문 시전 항목을 세우는 데 필요한 자료도 같은 파일에 낸다:
 *     · traditions  서브클래스(혈통·후원자·신비) → 주문 전통 (data/derived/subclasses.json)
 *     · archetypes  주문 시전 헌신(다중 클래스): 헌신·기본/전문가/달인 주문 시전 재주·폭 넓히기 재주, 핵심 능력치·전통·준비/즉흥 — 헌신 재주 본문에서
 *     · archetype   헌신 시전의 슬롯 단계(기본 4·6·8레벨에 1·2·3랭크, 전문가 12·14·16레벨에 4·5·6랭크, 달인 18·20레벨에 7·8랭크, 캔트립 2개)
 *                   — Player Core 「Spellcasting Archetypes」. 원본 데이터에는 표로 없어 여기 적는다.
 *     · focus       슬롯 없이 집중 주문만 쓰는 쪽의 능력치·전통(챔피언 헌신 주문=매력·신성, 레인저 수호자 주문=지혜·원시, 몽크 기 주문=지혜)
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
// ── 서브클래스 → 전통
const traditions = {};
try { for (const sc of (JSON.parse(fs.readFileSync(path.join(DEV, 'data/derived/subclasses.json'), 'utf8')).rows || [])) { if (!sc.tradition) continue; traditions[PFDoc.subclassSlug(sc.id, sc.class_id) || sc.id] = sc.tradition; } } catch (e) {}
// ── 주문 시전 헌신
const ABIL = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const BOOKS = /^Pathfinder (Player Core|Player Core 2|GM Core|Monster Core|Monster Core 2|NPC Core)$/;
const inBooks = d => BOOKS.test((d.system.publication || {}).title || '');
const archetypes = [], focus = [];
const abilOf = t => { const m = t.match(/spellcasting (?:attribute|ability)[^.]*? is (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)/i); return m ? ABIL[m[1].toLowerCase()] : null; };
const tradOf = t => { const m = t.match(/\b(?:are|they are) (arcane|divine|occult|primal)\b[^.]*\bspells\b[^.]*/i); if (!m) return null; return /\bor (arcane|divine|occult|primal)\b/i.test(m[0]) ? null : m[1].toLowerCase(); };   // "divine spells or occult spells" 처럼 고르는 경우는 비워 둔다
for (const d of PF.all('feats')) {
  const sl = d.system.slug || ''; if (!/-dedication$/.test(sl) || !inBooks(d)) continue;
  const t = text(d), tags = (d.system.traits && d.system.traits.otherTags) || [];
  const cls = sl.replace(/-dedication$/, ''), ability = abilOf(t);
  if (tags.includes('spellcasting-multiclass-archetype')) {
    const has = k => (PF.ref('feats', k) ? k : null);
    let breadth = null; for (const b of PF.all('feats')) if (/-breadth$/.test(b.system.slug || '') && ((b.system.prerequisites && b.system.prerequisites.value) || []).some(pq => new RegExp('^Basic ' + cls + ' Spellcasting$', 'i').test(pq.value || ''))) breadth = b.system.slug;
    archetypes.push({ class: cls, dedication: sl, basic: has('basic-' + cls + '-spellcasting'), expert: has('expert-' + cls + '-spellcasting'), master: has('master-' + cls + '-spellcasting'), breadth,
      ability, tradition: tradOf(t), type: /spell repertoire/i.test(t) ? 'spontaneous' : 'prepared' });
  } else if (ability) focus.push({ item: sl, ability, tradition: tradOf(t) });
}
// 클래스의 집중 주문 특성: 본문이 능력치·전통을 적어 둔 것. 클래스 항목 목록에 없는 경우가 있어(레인저·몽크) 클래스로 건다.
const FOCUS_FEATURES = { champion: 'devotion-spells', ranger: 'warden-spells', monk: 'ki-spells' };
for (const cls in FOCUS_FEATURES) {
  const d = PF.ref('feats', FOCUS_FEATURES[cls]); if (!d) { console.log('집중 주문 특성 없음:', cls); continue; }
  const t = text(d); const row = { class: cls, ability: abilOf(t), tradition: tradOf(t), source: FOCUS_FEATURES[cls] }; focus.push(row);
  // 그 클래스의 헌신으로 집중 주문을 얻을 때도 같은 능력치·전통 (헌신 본문에 따로 적히지 않았으면)
  if (PF.ref('feats', cls + '-dedication') && !focus.some(f => f.item === cls + '-dedication')) focus.push({ item: cls + '-dedication', ability: row.ability, tradition: row.tradition });
  else { const f = focus.find(f => f.item === cls + '-dedication'); if (f && !f.tradition) f.tradition = row.tradition; }
}
archetypes.sort((a, b) => a.class.localeCompare(b.class)); focus.sort((a, b) => String(a.class || a.item).localeCompare(String(b.class || b.item)));
const archetype = { cantrips: 2, source: 'Player Core, Spellcasting Archetypes',
  steps: [{ tier: 'basic', level: 4, rank: 1 }, { tier: 'basic', level: 6, rank: 2 }, { tier: 'basic', level: 8, rank: 3 }, { tier: 'expert', level: 12, rank: 4 }, { tier: 'expert', level: 14, rank: 5 }, { tier: 'expert', level: 16, rank: 6 }, { tier: 'master', level: 18, rank: 7 }, { tier: 'master', level: 20, rank: 8 }],
  prof: { dedication: 1, expert: 2, master: 3 }, breadth: '가장 높은 두 랭크를 뺀 각 랭크에 +1' };
const out = { traditions, archetype, archetypes, focus, note: '클래스별 하루 주문 슬롯. tools/derive/build_spell_slots.mjs 가 클래스 주문 시전 특성의 본문(1레벨 슬롯 수)에서 만든다. 손으로 고치지 말 것.', rules, bonus, rows };
fs.writeFileSync(path.join(DEV, 'data/derived/spell_slots.json'), JSON.stringify(out, null, 1) + '\n');
console.log('클래스', rules.map(r => r.class + '=' + r.first).join(' '), '· 행', rows.length, '· 덤 슬롯', bonus.length);
console.log('헌신 시전', archetypes.map(a => a.class + ':' + a.ability + '/' + (a.tradition || '선택') + '/' + a.type + (a.breadth ? '' : ' (폭 없음)')).join(' '));
console.log('집중 주문', focus.map(f => (f.class || f.item) + ':' + f.ability + '/' + (f.tradition || '선택')).join(' '), '· 전통', Object.keys(traditions).length);
