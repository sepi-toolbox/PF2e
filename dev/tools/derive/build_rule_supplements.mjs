// 원본(Foundry pf2e) 규칙에는 없지만 본문에는 적혀 있는 효과를 규칙으로 보태는 자료를 만든다.
//   → data/derived/rule_supplements.json  { note, rows:[검토용], rules:{ <항목 slug>: [규칙…] } }
//   계산 코어(core/pf_core.js)가 항목의 원래 규칙 뒤에 이 규칙을 이어 붙여 읽는다.
//
// 지금 만드는 것: 집중 주문 부여
//   재주·특성 본문이 집중 주문을 "얻는다/배운다"고 적은 문장을 찾아
//     · 하나를 그대로 얻으면            → { key:'FocusSpell', uuid }
//     · 여럿 중 하나를 고르면           → { key:'ChoiceSet', flag:'focusSpell', choices:[…] } + { key:'FocusSpell', uuid:'{item|flags.system.rulesSelections.focusSpell}' }
//   서브클래스(혈통·신비·결단·학파…)가 주는 집중 주문은 서브클래스 성장표가 맡으므로 여기서 빼고,
//   효과 자료(effects_db)에 이미 부여가 있는 항목도 뺀다.
// 사용: node tools/derive/build_rule_supplements.mjs [--list]
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const DEV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const J = f => JSON.parse(fs.readFileSync(path.join(DEV, f), 'utf8'));
const PFDoc = (() => { try { require(path.join(DEV, 'cs_pf2e.js')); return require(path.join(DEV, 'core/pf_doc.js')); } catch (e) { return null; } })();
const feats = J('data/store/feats.json'), spells = J('data/store/spells.json');
const EDB = (() => { const e = J('data/derived/effects_db.json'); return e.EFFECTS_DB || e; })();
const BOOKS = /^Pathfinder (Player Core|Player Core 2|GM Core|Monster Core|Monster Core 2|NPC Core)$/;
const sById = {}; for (const s of spells) sById[s._id] = s;
const subSlugs = new Set(); for (const s of (J('data/derived/subclasses.json').rows || [])) { subSlugs.add(s.id); const sl = PFDoc && PFDoc.subclassSlug(s.id, s.class_id); if (sl) subSlugs.add(sl); }
// 본문이 다른 항목들을 나열만 하는 설명용 특성
const SKIP = { 'witch-lessons': '교훈 목록 설명(교훈마다 따로 항목이 있다)' };

const isFocus = s => s && (s.system.traits.value || []).includes('focus');
const GRANT = /\b[Yy]ou (?:also )?(?:gain|learn)\b|\b[Yy]ou can cast the §[^§]*§ [a-z]+ spell\b/;
const CHOICE = /your choice of|[Cc]hoose either|, or another|§ or §|from these/;
const rows = [], rules = {};
for (const x of feats) {
  if (!BOOKS.test((x.system.publication || {}).title || '')) continue;
  const slug = x.system.slug; if (!slug || subSlugs.has(slug) || SKIP[slug]) continue;
  const html = String(x._desc_en || (x.system.description && x.system.description.value) || '');
  if (html.indexOf('spells-srd') === -1) continue;
  // 문장 단위로: 링크는 §id§ 로 바꿔 둔다
  const text = html.replace(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([A-Za-z0-9]+)\](?:\{[^}]*\})?/g, '§$1§').replace(/@UUID\[[^\]]+\]\{([^}]*)\}/g, '$1').replace(/<\/(p|li|h\d)>|<br\s*\/?>/g, '. ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const sents = text.split(/(?<=[.!?])\s+/);
  let got = null;
  for (let i = 0; i < sents.length && !got; i++) {
    const s = sents[i]; if (!GRANT.test(s) && !/^Choose either\b/.test(s)) continue;
    // 고르는 문장 뒤에 목록이 따로 이어지는 경우(수호자 주문) 다음 문장들까지 본다
    let ids = [...s.matchAll(/§([A-Za-z0-9]+)§/g)].map(m => m[1]).filter(id => isFocus(sById[id]));
    let choice = CHOICE.test(s);
    if (!ids.length && choice) {   // 목록 항목이 한 문장씩 이어진다. 링크가 없는 문장이나 Special 이 나오면 끝
      for (let k = i + 1; k < sents.length; k++) { if (/^\W*Special\b/.test(sents[k])) break; const more = [...sents[k].matchAll(/§([A-Za-z0-9]+)§/g)].map(m => m[1]).filter(id => isFocus(sById[id])); if (!more.length) { if (ids.length) break; if (k > i + 2) break; continue; } ids = ids.concat(more); }
    }
    if (!ids.length) continue;
    // 얻는 문장이면 "얻는다" 뒤에 나온 링크만
    if (!choice) { const at = s.search(GRANT); ids = [...s.slice(at).matchAll(/§([A-Za-z0-9]+)§/g)].map(m => m[1]).filter(id => isFocus(sById[id])); if (!ids.length) continue; ids = ids.slice(0, 1); }
    ids = [...new Set(ids)];
    got = { ids, choice: choice && ids.length > 1, sentence: s.replace(/§([A-Za-z0-9]+)§/g, (m, id) => '[' + (sById[id] ? sById[id].name : id) + ']').trim().slice(0, 200) };
  }
  if (!got) continue;
  const has = ((EDB[slug] && EDB[slug].rows) || []).some(r => r.type === 'grant_focus_spell');
  const row = { item: slug, category: x.system.category, level: x.system.level.value, pick: got.choice ? 1 : 0, spells: got.ids.map(id => sById[id].system.slug), sentence: got.sentence };
  if (has) { row.skipped = '효과 자료에 이미 부여가 있음'; rows.push(row); continue; }
  rows.push(row);
  const U = id => 'Compendium.pf2e.spells-srd.Item.' + id;
  rules[slug] = got.choice
    ? [{ key: 'ChoiceSet', flag: 'focusSpell', prompt: '집중 주문', choices: got.ids.map(id => ({ value: U(id) })) }, { key: 'FocusSpell', uuid: '{item|flags.system.rulesSelections.focusSpell}' }]
    : [{ key: 'FocusSpell', uuid: U(got.ids[0]) }];
}
rows.sort((a, b) => a.item.localeCompare(b.item));
const out = { note: '본문에는 있지만 원본 규칙에 없는 효과를 보태는 규칙. tools/derive/build_rule_supplements.mjs 가 재주·특성 본문에서 만든다. 손으로 고치지 말 것.', rows, rules: Object.fromEntries(Object.keys(rules).sort().map(k => [k, rules[k]])) };
fs.writeFileSync(path.join(DEV, 'data/derived/rule_supplements.json'), JSON.stringify(out, null, 1) + '\n');
console.log('집중 주문 부여', Object.keys(rules).length, '(그중 고르는 것', rows.filter(r => r.pick && !r.skipped).length + ')', '· 이미 있어 뺀 것', rows.filter(r => r.skipped).length);
if (process.argv.includes('--list')) for (const r of rows) console.log((r.skipped ? '  - ' : (r.pick ? '  ? ' : '  + ')) + r.item.padEnd(30), r.category.padEnd(12), r.spells.join(',').slice(0, 58).padEnd(58), '|', r.sentence.slice(0, 95));
