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
//   선천 주문 부여
//   혈통 재주·유산 본문의 "You can cast [X] … as a (N랭크) (전통) innate spell (횟수)" / "You gain [X] and [Y] as … innate spells" 문장에서
//     → { key:'InnateSpell', uuid, tradition, rank, uses }   uses: 'at-will' | '<n>/day' | '<n>/week'
//   주문을 고르는 재주·유산은 아래 「고르는 선천 주문」에서 선택 칸(ChoiceSet)과 함께 만든다.
// 사용: node tools/derive/build_rule_supplements.mjs [--list] [--out <파일>]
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
    // "…(A if your deity allows heal, B if your deity allows harm)": 그 주문은 신격의 신성한 원천이 맞을 때만 고를 수 있다
    const cond = {}; for (const m of s.matchAll(/§([A-Za-z0-9]+)§\s*if your deity allows\s*(heal|harm)\b/g)) cond[m[1]] = ['deity:primary:font:' + m[2]];
    got = { ids, cond, choice: choice && ids.length > 1, sentence: s.replace(/§([A-Za-z0-9]+)§/g, (m, id) => '[' + (sById[id] ? sById[id].name : id) + ']').trim().slice(0, 200) };
  }
  if (!got) continue;
  const has = ((EDB[slug] && EDB[slug].rows) || []).some(r => r.type === 'grant_focus_spell');
  const row = { item: slug, category: x.system.category, level: x.system.level.value, pick: got.choice ? 1 : 0, spells: got.ids.map(id => sById[id].system.slug), sentence: got.sentence };
  if (has) { row.skipped = '효과 자료에 이미 부여가 있음'; rows.push(row); continue; }
  rows.push(row);
  const U = id => 'Compendium.pf2e.spells-srd.Item.' + id;
  rules[slug] = got.choice
    ? [{ key: 'ChoiceSet', flag: 'focusSpell', prompt: '집중 주문', choices: got.ids.map(id => got.cond[id] ? { value: U(id), predicate: got.cond[id] } : { value: U(id) }) }, { key: 'FocusSpell', uuid: '{item|flags.system.rulesSelections.focusSpell}' }]
    : [{ key: 'FocusSpell', uuid: U(got.ids[0]) }];
}
// ── 선천 주문
const heritages = J('data/store/heritages.json');
const NUMW = { once: 1, twice: 2, 'three times': 3 };
const irows = [];
for (const x of feats.concat(heritages)) {
  if (!BOOKS.test((x.system.publication || {}).title || '')) continue;
  const slug = x.system.slug; if (!slug) continue;
  const html = String(x._desc_en || (x.system.description && x.system.description.value) || '');
  if (!/innate/i.test(html) || html.indexOf('spells-srd') === -1) continue;
  const text = html.replace(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([A-Za-z0-9]+)\](?:\{[^}]*\})?/g, '§$1§').replace(/@UUID\[[^\]]+\]\{([^}]*)\}/g, '$1').replace(/<\/(p|li|h\d)>|<br\s*\/?>/g, '. ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const out = [];
  for (const s of text.split(/(?<=[.!?])\s+/)) {
    if (!/innate/i.test(s)) continue;
    const ids = [...new Set([...s.matchAll(/§([A-Za-z0-9]+)§/g)].map(m => m[1]).filter(id => sById[id]))]; if (!ids.length) continue;
    if (!/\b(can cast|gain)\b/i.test(s)) continue;
    const tm = [...s.matchAll(/\b(arcane|divine|occult|primal)\b/gi)].map(m => m[1].toLowerCase()); const tradition = new Set(tm).size === 1 ? tm[0] : null;
    const rm = s.match(/(\d+)(?:st|nd|rd|th)-rank/); const rank = rm ? +rm[1] : null;
    let uses = '1/day'; const um = s.match(/\b(once|twice|three times) per (day|week)\b/i);
    if (/\bat will\b/i.test(s)) uses = 'at-will'; else if (um) uses = NUMW[um[1].toLowerCase()] + '/' + um[2].toLowerCase();
    const either = /\beither\b/i.test(s);
    for (const id of ids) { const sp = sById[id], cantrip = (sp.system.traits.value || []).includes('cantrip'); out.push({ id, slug: sp.system.slug, tradition, rank, uses: cantrip && !um ? 'at-will' : uses, either }); }
    irows.push({ item: slug, kind: 'innate', type: x.type, level: (x.system.level || {}).value || 0, spells: ids.map(id => sById[id].system.slug), tradition, rank, uses, either, sentence: s.replace(/§([A-Za-z0-9]+)§/g, (m, id) => '[' + sById[id].name + ']').trim().slice(0, 200) });
  }
  if (!out.length) continue;
  // "If you're a master in Arcana, the spell is heightened to 3rd rank; if you're legendary, it is heightened to 4th rank."
  let rankBySkill = null; const RANKW = { expert: 2, master: 3, legendary: 4 };
  const hm = text.match(/If you(?:'|’)re an? (expert|master|legendary) in ([A-Z][a-z]+), the spell is heightened to (\d+)(?:st|nd|rd|th) rank(?:; if you(?:'|’)re (expert|master|legendary), it(?: i|')s heightened to (\d+)(?:st|nd|rd|th) rank)?/);
  if (hm) { rankBySkill = { skill: hm[2].toLowerCase(), at: { [RANKW[hm[1]]]: +hm[3] } }; if (hm[4]) rankBySkill.at[RANKW[hm[4]]] = +hm[5]; }
  rules[slug] = (rules[slug] || []).concat(out.map(o => { const r = { key: 'InnateSpell', uuid: 'Compendium.pf2e.spells-srd.Item.' + o.id, uses: o.uses }; if (o.tradition) r.tradition = o.tradition; if (o.rank) r.rank = o.rank; if (rankBySkill) r.rankBySkill = rankBySkill; if (o.either) r.either = true; return r; }));
}
// ── 고르는 선천 주문
//   본문이 주문을 정해 주지 않고 고르게 하는 것: "Choose one cantrip from the primal spell list. You can cast this spell as a primal innate spell at will."
//     · 원본에 주문 선택 칸이 이미 있으면(천상의 마법·마녀의 마법) 그 답을 선천 주문으로 잇는다. 둘을 고르는데 칸이 하나면 둘째 칸을 보탠다
//     · 본문이 후보를 링크로 늘어놓으면 그 목록에서                          (Choose either [Bless] or [Bane])
//     · 주문 목록에서 고르면 조건으로                                         (캔트립 / N랭크 · 전통 · 흔함)
//     · 전통부터 고르는 것은 전통 칸을 먼저 둔다                              (샘솟는 노움, 뼈 마법)
//   옛 선택 칸(효과 자료의 spell_* 선택)이 있는 재주는 그쪽이 맡으므로 뺀다.
const TR = 'arcane|divine|occult|primal';
const TRKO = { arcane: '비전', divine: '신성', occult: '오컬트', primal: '원시' };   // 주문 탭이 쓰는 이름
const SEL = f => '{item|flags.system.rulesSelections.' + f + '}';
const later = [];   // 다른 재주의 선천 주문 전통을 따르는 것: 그 재주들의 규칙이 다 만들어진 뒤에 채운다
for (const x of feats.concat(heritages)) {
  if (!BOOKS.test((x.system.publication || {}).title || '')) continue;
  const slug = x.system.slug; if (!slug || (rules[slug] || []).some(r => r.key === 'InnateSpell')) continue;
  const html = String(x._desc_en || (x.system.description && x.system.description.value) || '');
  if (!/innate/i.test(html)) continue;
  const text = html.replace(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([A-Za-z0-9]+)\](?:\{[^}]*\})?/g, '§$1§').replace(/@UUID\[[^\]]+\]\{([^}]*)\}/g, '$1').replace(/<\/(p|li|h\d)>|<br\s*\/?>/g, '. ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const sents = text.split(/(?<=[.!?])\s+/);
  const k = sents.findIndex(s => /innate/i.test(s) && /\b(can cast|can use)\b/i.test(s) && !/§/.test(s) && /\b(th(?:is|e)(?: chosen)? (?:spell|cantrip)|chosen spells|each of these spells)\b/i.test(s));
  if (k < 0) continue;
  let c = -1; for (let i = k - 1; i >= 0; i--) if (/\bChoose\b/.test(sents[i])) c = i;   // 고르는 문장(여럿이면 맨 앞)부터 선천 문장 앞까지
  if (c < 0) continue;
  const inn = sents[k], pick = sents.slice(c, k).join(' ');
  const old = EDB[slug] && EDB[slug].choice && /^spell_/.test(EDB[slug].choice.kind || '');
  const row = { item: slug, kind: 'innate', type: x.type, level: (x.system.level || {}).value || 0, spells: [], pick: 1, sentence: (pick + ' ' + inn).replace(/§([A-Za-z0-9]+)§/g, (m, id) => '[' + (sById[id] ? sById[id].name : id) + ']').trim().slice(0, 220) };
  if (old) { row.skipped = '옛 선택 칸이 있음'; row.uses = '-'; irows.push(row); continue; }
  const two = /\bChoose two\b/.test(pick), common = /\bcommon\b/.test(pick);
  const um = inn.match(/\b(once|twice|three times) per (day|week)\b/i) || pick.match(/\b(once|twice|three times) per (day|week)\b/i);
  const uses = /\bat will\b/i.test(inn) ? 'at-will' : (um ? NUMW[um[1].toLowerCase()] + '/' + um[2].toLowerCase() : '1/day');
  const rm = inn.match(/(\d+)(?:st|nd|rd|th)-rank/); const rank = rm ? +rm[1] : null;
  // 전통: 선천 문장에 하나만 적혀 있으면 그것, 전통을 고르게 하면 전통 칸
  const it = [...new Set([...inn.matchAll(new RegExp('\\b(' + TR + ')\\b', 'gi'))].map(m => m[1].toLowerCase()))];
  const tm = text.match(new RegExp('Choose (' + TR + '), (' + TR + '),? or (' + TR + ')\\.')) || text.match(new RegExp('whether your innate spells are (' + TR + ') or (' + TR + ')'));
  const tlist = tm ? tm.slice(1).filter(Boolean) : null;
  const out = []; let tradition = it.length === 1 ? it[0] : null;
  if (tlist) { out.push({ key: 'ChoiceSet', flag: 'innateTradition', prompt: '선천 주문 전통', choices: tlist.map(t => ({ value: t, label: TRKO[t] })) }); tradition = SEL('innateTradition'); }
  const grant = (ref, rk) => { const r = { key: 'InnateSpell', uuid: ref, uses }; if (tradition) r.tradition = tradition; if (rk) r.rank = rk; out.push(r); };
  const own = (x.system.rules || []).filter(r => r.key === 'ChoiceSet' && r.choices && !Array.isArray(r.choices) && r.choices.itemType === 'spell');
  const ids = [...new Set([...pick.matchAll(/§([A-Za-z0-9]+)§/g)].map(m => m[1]).filter(id => sById[id]))];
  const ranked = [...pick.matchAll(new RegExp('one (?:common )?(\\d+)(?:st|nd|rd|th)-rank (' + TR + ') spell', 'g'))].map(m => ({ rank: +m[1], tradition: m[2] }));
  const lm = pick.match(new RegExp('from (?:either )?the (' + TR + ') spell list(?: or the (' + TR + ') spell list)?'));
  const noRitual = { not: 'item:ritual' };
  // "같은 혈통의 다른 재주로 얻은 선천 주문과 같은 전통에서 N랭크 주문 하나"                (초월적 통찰력)
  const same = pick.match(/one (common )?(\d+)(?:st|nd|rd|th)-rank spell from the same tradition as an innate spell you previously gained from another (\w+) ancestry feat/);
  if (same && !own.length) { later.push({ slug, row, trait: same[3], rank: +same[2], common: !!same[1], uses }); continue; }
  if (own.length) {
    for (const r of own) grant('spells:' + SEL(r.flag), rank);
    if (two && own.length === 1) { const r2 = JSON.parse(JSON.stringify(own[0])); r2.flag = own[0].flag + '2'; r2.prompt = '선천 주문 (둘째)'; delete r2.adjustName; out.push(r2); grant('spells:' + SEL(r2.flag), rank); }
    row.how = '원본 선택 칸';
  } else if (ids.length > 1) {
    const U = id => 'Compendium.pf2e.spells-srd.Item.' + id;
    for (let i = 0; i < (two ? 2 : 1); i++) { const f = 'innateSpell' + (i ? i + 1 : ''); out.push({ key: 'ChoiceSet', flag: f, prompt: i ? '선천 주문 (둘째)' : '선천 주문', choices: ids.map(id => ({ value: U(id) })) }); grant(SEL(f), rank); }
    row.spells = ids.map(id => sById[id].system.slug); row.how = '본문 목록';
  } else if (ranked.length) {
    ranked.forEach((q, i) => { const f = 'innateSpell' + (i ? i + 1 : ''); const filter = ['item:rank:' + q.rank, { not: 'item:trait:cantrip' }, noRitual, 'item:tradition:' + q.tradition]; if (common) filter.push('item:rarity:common');
      out.push({ key: 'ChoiceSet', flag: f, prompt: '선천 주문 (' + q.rank + '랭크)', choices: { itemType: 'spell', filter } }); if (!tradition) tradition = q.tradition; grant(SEL(f), q.rank); });
    row.how = ranked.map(q => q.rank + '랭크 ' + q.tradition).join(' + ');
  } else if (/\bone (?:common )?cantrip\b/.test(pick)) {
    const filter = ['item:trait:cantrip'];
    if (lm) { const ts = lm.slice(1).filter(Boolean); filter.push(ts.length > 1 ? { or: ts.map(t => 'item:tradition:' + t) } : 'item:tradition:' + ts[0]); }
    else if (tlist) filter.push('item:tradition:' + SEL('innateTradition'));
    else if (tradition) filter.push('item:tradition:' + tradition);
    if (common) filter.push('item:rarity:common');
    out.push({ key: 'ChoiceSet', flag: 'innateSpell', prompt: '선천 캔트립', choices: { itemType: 'spell', filter } }); grant(SEL('innateSpell'), null);
    row.how = '캔트립 ' + JSON.stringify(filter.slice(1));
  } else { row.skipped = '고르는 방식을 읽지 못함'; row.uses = '-'; irows.push(row); continue; }
  row.tradition = tlist ? tlist.join('/') : tradition; row.rank = rank; row.uses = uses; irows.push(row);
  rules[slug] = (rules[slug] || []).concat(out);
}
for (const L of later) {
  const trs = new Set();
  for (const y of feats) {
    if (y.system.slug === L.slug || !BOOKS.test((y.system.publication || {}).title || '') || y.system.category !== 'ancestry' || !((y.system.traits || {}).value || []).includes(L.trait)) continue;
    const rs = (y.system.rules || []).concat(rules[y.system.slug] || []);
    for (const r of rs) if (r.key === 'InnateSpell') { if (/^[a-z]+$/.test(r.tradition || '')) trs.add(r.tradition); else for (const c of rs) if (c.key === 'ChoiceSet' && c.flag === 'innateTradition') for (const o of c.choices) trs.add(o.value); }
  }
  const ts = [...trs].sort(), out = [], row = L.row;
  if (!ts.length) { row.skipped = '전통을 정할 재주가 없음'; row.uses = '-'; irows.push(row); continue; }
  let tradition = ts[0];
  if (ts.length > 1) { out.push({ key: 'ChoiceSet', flag: 'innateTradition', prompt: '선천 주문 전통', choices: ts.map(t => ({ value: t, label: TRKO[t] })) }); tradition = SEL('innateTradition'); }
  const filter = ['item:rank:' + L.rank, { not: 'item:trait:cantrip' }, { not: 'item:ritual' }, 'item:tradition:' + tradition]; if (L.common) filter.push('item:rarity:common');
  out.push({ key: 'ChoiceSet', flag: 'innateSpell', prompt: '선천 주문 (' + L.rank + '랭크)', choices: { itemType: 'spell', filter } });
  out.push({ key: 'InnateSpell', uuid: SEL('innateSpell'), uses: L.uses, tradition, rank: L.rank });
  row.how = L.rank + '랭크 · ' + L.trait + ' 혈통 재주의 선천 주문 전통'; row.tradition = ts.join('/'); row.rank = L.rank; row.uses = L.uses; irows.push(row);
  rules[L.slug] = (rules[L.slug] || []).concat(out);
}
// 재주 본문이 아니라 클래스 설명에만 적힌 선택
//   몽크의 기 주문: 처음 기 주문을 얻을 때 신성 주문인지 오컬트 주문인지 정한다 (Player Core 2, 몽크 「Qi Spells」). 수치는 같고 전통 표기만 달라진다.
{ const add = { key: 'ChoiceSet', flag: 'focusTradition', prompt: '기 주문 전통', choices: ['divine', 'occult'].map(t => ({ value: t, label: TRKO[t] })) };
  if (feats.some(x => x.system.slug === 'qi-spells')) { rules['qi-spells'] = (rules['qi-spells'] || []).concat([add]);
    rows.push({ item: 'qi-spells', kind: 'tradition', type: 'feat', level: 1, spells: [], pick: 1, sentence: 'When you gain your first qi spell, decide whether your qi spells are divine spells or occult spells.' }); } }
irows.sort((a, b) => a.item.localeCompare(b.item));
rows.sort((a, b) => a.item.localeCompare(b.item));
for (const r of irows) rows.push(r);
const out = { note: '본문에는 있지만 원본 규칙에 없는 효과를 보태는 규칙. tools/derive/build_rule_supplements.mjs 가 재주·특성 본문에서 만든다. 손으로 고치지 말 것.', rows, rules: Object.fromEntries(Object.keys(rules).sort().map(k => [k, rules[k]])) };
const oi = process.argv.indexOf('--out'); const OUTF = oi > 0 ? process.argv[oi + 1] : path.join(DEV, 'data/derived/rule_supplements.json');
fs.writeFileSync(OUTF, JSON.stringify(out, null, 1) + '\n');
{ const F = rows.filter(r => r.kind !== 'innate' && r.kind !== 'tradition'), I = irows.filter(r => !r.skipped);
  console.log('집중 주문 부여', F.filter(r => !r.skipped).length, '(그중 고르는 것', F.filter(r => r.pick && !r.skipped).length + ')', '· 이미 있어 뺀 것', F.filter(r => r.skipped).length,
    '· 선천 주문 부여', new Set(I.filter(r => !r.pick).map(r => r.item)).size, '항목', I.filter(r => !r.pick).reduce((n, r) => n + r.spells.length, 0), '주문 · 고르는 선천 주문', I.filter(r => r.pick).length, '항목 (옛 선택 칸이 맡아 뺀 것', irows.filter(r => r.skipped).length + ')'); }
if (process.argv.includes('--list')) for (const r of rows) if (r.kind === 'innate') console.log((r.skipped ? '  - ' : (r.pick ? '  i?' : '  i ')) + r.item.padEnd(30), String(r.tradition || '?').padEnd(7), String(r.rank || '-').padEnd(2), String(r.uses).padEnd(8), (r.how || r.skipped || r.spells.join(',')).slice(0, 44).padEnd(44), '|', r.sentence.slice(0, 100)); else console.log((r.skipped ? '  - ' : (r.pick ? '  ? ' : '  + ')) + r.item.padEnd(30), r.category.padEnd(12), r.spells.join(',').slice(0, 58).padEnd(58), '|', r.sentence.slice(0, 95));
