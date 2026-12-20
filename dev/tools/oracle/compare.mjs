// 시트 수치(values) ⇔ Foundry 수치(expect) 대조. 옛 앱 수치와 새 계산 코어 수치를 같은 기준으로 잰다.
// values 형식: { hp, ac, fort, ref, will, perception, classDC, speed, abilities{}, skills{}, skillRanks{0~4},
//   ranks{fort,ref,will,perception,classDC,attacks{},defenses{},spellcasting}, casting[{dc,atk,slots{}}], strikes{slug:{mod,dmg}},
//   lores{}, senses[], languages[], resist[], weak[], immune[], size, focus, speeds{} }
const SKILLS = ['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const ABILS = ['str','dex','con','int','wis','cha'];
const norm = v => Array.isArray(v) ? JSON.stringify([...v].sort()) : (v && typeof v === 'object' ? JSON.stringify(Object.keys(v).sort().map(k => [k, v[k]])) : v);

// base=true 면 기준선(0단계)과 같은 항목만, false 면 코어가 내는 확장 항목까지.
export function compare(values, expect, { extended = false } = {}) {
  const rows = []; const add = (group, key, got, want) => rows.push({ group, key, got, want, ok: norm(got) === norm(want) });
  const v = values || {}, e = expect;
  for (const k of ['hp','ac','fort','ref','will','perception','classDC','speed']) add('핵심', k, v[k], e[k]);
  for (const k of ABILS) add('능력치', 'abil.' + k, v.abilities?.[k], e.abilities[k]);
  for (const k of SKILLS) add('기술', 'skill.' + k, v.skills?.[k], e.skills[k]);
  const r = v.ranks || {}, er = e.ranks;
  for (const k of ['fort','ref','will','perception','classDC']) add('숙련', 'rank.' + k, r[k], er[k]);
  for (const k of ['simple','martial','advanced','unarmed']) add('숙련', 'rank.atk.' + k, r.attacks?.[k] ?? 0, er.attacks[k] ?? 0);
  for (const k of ['light','medium','heavy','unarmored']) add('숙련', 'rank.def.' + k, r.defenses?.[k] ?? 0, er.defenses[k] ?? 0);
  const ecast = (e.casting || []).filter(x => x.type && x.type !== 'focus' && x.type !== 'innate' && x.type !== 'ritual');
  const vcast = v.casting || [];
  // Foundry 쪽에 시전 항목이 없으면(가져오기 파일에 시전 정보가 없던 표본) 견줄 것이 없다.
  if (ecast.length) {
    if (!vcast.length) add('주문', 'spell.entry', '없음', '있음');
    else {
      add('주문', 'spell.dc', vcast[0].dc, ecast[0].dc); add('주문', 'spell.atk', vcast[0].atk, ecast[0].atk);
      for (let rk = 1; rk <= 10; rk++) { const a = vcast[0].slots?.[rk] || 0, b = ecast[0].slots?.[rk] || 0; if (a || b) add('주문 슬롯', 'slots.' + rk, a, b); }
    }
  }
  // 집중 주문 항목(Foundry 가 따로 세우는 "○○ Focus Tradition"): 능력치가 클래스 핵심 능력치와 다를 수 있다(챔피언=매력)
  const efoc = (e.casting || []).find(x => x.type === 'focus');
  if (efoc && v.focusCast) { add('주문', 'focus.dc', v.focusCast.dc, efoc.dc); add('주문', 'focus.atk', v.focusCast.atk, efoc.atk); }
  const est = Object.fromEntries((e.strikes || []).filter(x => x.item).map(x => [x.item, x]));
  for (const slug in (v.strikes || {})) { if (!est[slug]) continue; add('타격 명중', 'strike.' + slug, v.strikes[slug].mod, est[slug].mod); if (extended) add('타격 피해', 'dmg.' + slug, v.strikes[slug].dmg, est[slug].dmg); }
  if (extended) {
    for (const k of SKILLS) add('기술 등급', 'skillRank.' + k, v.skillRanks?.[k], e.skillRanks[k]);
    add('숙련', 'rank.spellcasting', r.spellcasting ?? 0, er.spellcasting ?? 0);
    for (const k in er.attacks) if (!['simple','martial','advanced','unarmed'].includes(k)) add('숙련(세부)', 'rank.atk.' + k, r.attacks?.[k] ?? 0, er.attacks[k]);
    for (const k in (r.attacks || {})) if (!(k in er.attacks) && r.attacks[k] > 0) add('숙련(세부)', 'rank.atk.' + k, r.attacks[k], 0);
    // 지식은 이름 표기(한글/영문)가 달라 등급:수정치 묶음으로 견준다
    add('지식', 'lores', Object.values(v.lores || {}).map(x => x.rank + ':' + x.mod), Object.values(e.lores || {}).map(x => x.rank + ':' + x.mod));
    add('감각', 'senses', v.senses || [], e.senses || []);
    add('언어', 'languages', v.languages || [], e.languages || []);
    add('저항·약점·면역', 'resist', v.resist || [], e.resist || []); add('저항·약점·면역', 'weak', v.weak || [], e.weak || []); add('저항·약점·면역', 'immune', v.immune || [], e.immune || []);
    add('크기', 'size', v.size, e.size); add('집중 점수', 'focus', v.focus ?? 0, e.focus ?? 0);
    add('이동', 'speeds', Object.fromEntries(Object.entries(v.speeds || {}).filter(([k]) => k !== 'travel')), Object.fromEntries(Object.entries(e.speeds || {}).filter(([k]) => k !== 'travel')));
    if (e.bulk) add('부피', 'bulk', v.bulk ? [v.bulk.value, v.bulk.light, v.bulk.max, v.bulk.enc] : null, [e.bulk.value, e.bulk.light, e.bulk.max, e.bulk.enc]);
  }
  return rows;
}

// 예외 목록(exceptions.json): Foundry 값이 규칙서와 다르거나, 가져오기 과정에서 생긴 차이. 틀림으로 세지 않고 따로 센다.
export function applyExceptions(id, rows, exceptions) {
  for (const r of rows) { if (r.ok) continue; const ex = (exceptions || []).find(x => new RegExp('^(' + x.ids + ')$').test(id) && new RegExp('^(' + x.key + ')$').test(r.key)); if (ex) { r.ok = true; r.exception = ex.reason; } }
  return rows;
}
export function summarize(all) { // all = [{id, rows}]
  const tot = {}, ok = {}; let full = [], exc = 0;
  for (const { id, rows } of all) { let allok = true; for (const r of rows) { if (r.exception) exc++; tot[r.group] = (tot[r.group] || 0) + 1; ok[r.group] = (ok[r.group] || 0) + (r.ok ? 1 : 0); if (!r.ok) allok = false; } if (allok) full.push(id); }
  const T = Object.values(tot).reduce((a, b) => a + b, 0), O = Object.values(ok).reduce((a, b) => a + b, 0);
  return { groups: Object.keys(tot).map(g => ({ group: g, ok: ok[g], total: tot[g] })), ok: O, total: T, full, chars: all.length, exceptions: exc };
}
export function printSummary(s, title) {
  console.log('== ' + title + ' ==');
  for (const g of s.groups) console.log(`  ${g.group}: ${g.ok}/${g.total} (${Math.floor(100 * g.ok / g.total)}%)`);
  console.log(`  전체 ${s.ok}/${s.total} (${Math.floor(100 * s.ok / s.total)}%) · 모든 수치가 일치한 캐릭터 ${s.full.length}/${s.chars}` + (s.exceptions ? ` · 그중 예외로 인정한 값 ${s.exceptions}` : ''));
}
