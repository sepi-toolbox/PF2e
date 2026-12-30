/* 모험 요소: 모험 책에서 온, 마스터만 줄 수 있는 것(아이템, 룬, 배경 …).
 *
 * 모험 요소만의 예외는 모두 이 파일에 둔다. 다른 파일은 자료에 붙은 표시(_gm, _true, _rune)를 직접 보지 않고 여기에 묻는다.
 *   자료      data/store/adventure_items.json. tools/derive/build_adventure.mjs 가 만든다. 문서의 _cat 이 들어갈 분류다(없으면 equipment)
 *   읽기      cs_pf2e.js 가 분류마다 늘 '닫힌 자료'로 붙인다. 그래서 플레이어의 목록에는 없지만, 받은 것은 이름과 수치가 그대로 나온다
 *   보이는 곳 마스터가 플레이어의 시트를 열었을 때, 그 세션에서 켠 모험의 것만. 고르는 창에서는 '모험용' 묶음에 따로 나온다
 *   진짜 이름 이름이 정체를 드러내는 것은 생김새로 지은 이름으로 보이고, 진짜 이름(_true)은 마스터 화면에만 나온다. 저장되는 자료에는 넣지 않는다
 */
(function (root) {
  'use strict';
  const LABEL = '모험용';
  // 공용 고르는 창의 종류 → [자료 분류, 고르는 항목으로 바꾸기]. 새 종류의 모험 요소가 생기면 여기에 한 줄을 더한다
  const PICK = { background: ['backgrounds', d => PF2eBg.backgroundToLegacy(d)] };

  const is = d => !!(d && d._gm);
  const isMaster = () => typeof _isGM !== 'undefined' && !!_isGM;
  const docs = cat => isMaster() ? PF2eData.adventureDocs(cat) : [];
  const all = cat => PF2eData.whole(cat).filter(is);
  const docOf = item => { const d = item && PF2eData.ref('equipment', item.slug || (item.system && item.system.slug) || item.id); return is(d) ? d : null; };

  // ── 고르는 창 ──
  // 마스터만 보는 목록과 설명에는 진짜 이름만 적는다. 주는 물건 자체에는 보이는 이름이 들어간다
  const asTrue = (item, d) => d && d._true ? { ...item, name_ko: d._true, name_en: d._true_en } : item;
  const items = () => docs('equipment').map(d => asTrue(PF2eEquip.brief(d), d));
  const forMaster = item => asTrue(item, isMaster() && docOf(item));
  const runes = () => docs('equipment').filter(d => d._rune).map(d => ({ ...PF2eEquip.toLegacy(d), ..._runeFields(d._rune) }));
  const options = type => PICK[type] ? docs(PICK[type][0]).map(PICK[type][1]) : [];

  // 효과 줄(_effects_rows). 모양은 effects_db.js 와 같고, getEffectRows 가 그 표에 없는 것만 여기서 찾는다
  const effects = slug => { for (const [cat] of Object.values(PICK)) { const d = PF2eData.ref(cat, slug); if (is(d) && d._effects_rows) return d._effects_rows; } return []; };

  // ── 진짜 이름(마스터 화면에서만 값이 있다) ──
  const trueName = item => { const d = isMaster() && docOf(item); return (d && d._true) || ''; };
  const names = item => { const d = isMaster() && docOf(item); return d && d._true ? [d.name_ko, d._true] : []; };      // 검색은 두 이름 모두로
  const trueNameHtml = item => { const n = trueName(item); return n ? `<div class="gm-true"><strong>진짜 이름</strong> ${n} <span>(마스터에게만 보임)</span></div>` : ''; };

  // ── Foundry 와 주고받기: 모험 요소는 한국어 이름으로 찾는다. Foundry 에서는 식별값이 없거나 바탕 무기의 것(longsword)이다 ──
  const exportName = d => is(d) ? d.name_ko : '';
  const byName = (cat, name) => all(cat).find(d => d.name_ko === name || (d._true && d._true === name)) || null;

  root.PFAdventure = { LABEL, is, items, forMaster, names, runes, options, effects, trueName, trueNameHtml, exportName, byName };
})(typeof window !== 'undefined' ? window : globalThis);
