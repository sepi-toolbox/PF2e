/* 모험 요소: 모험 책에서 온, 마스터만 줄 수 있는 것(아이템, 룬, 배경 …).
 *
 * 모험 요소만의 예외는 모두 이 파일에 둔다. 다른 파일은 자료에 붙은 표시(_gm, _true, _known, _rune)를 직접 보지 않고 여기에 묻는다.
 *   자료      data/store/adventure_items.json. tools/derive/build_adventure.mjs 가 만든다. 문서의 _cat 이 들어갈 분류다(없으면 equipment)
 *   읽기      cs_pf2e.js 가 분류마다 늘 '닫힌 자료'로 붙인다. 그래서 플레이어의 목록에는 없지만, 받은 것은 이름과 수치가 그대로 나온다
 *   보이는 곳 마스터가 플레이어의 시트를 열었을 때, 그 세션에서 켠 모험의 것만. 고르는 창에서는 '모험용' 묶음에 따로 나온다
 *   진짜 이름 이름이 정체를 드러내는 것은 생김새로 지은 이름으로 보이고, 진짜 이름(_true)은 마스터 화면에만 나온다. 저장되는 자료에는 넣지 않는다
 *   감정      그런 물건은 문서가 둘이다. 감정한 문서는 식별값 끝이 -known 이고 _known 에 감정 전 식별값이 있다. 마스터가 가진 물건의 정보 창에서
 *             감정을 누르면 물건이 가리키는 문서만 바뀐다. 규칙은 Foundry 의 미감정과 같다: 감정 전에는 값, 레벨, 희귀도 색, 정체를 드러내는 특성, 투자 효과가 없다. 룬, 횟수, 착용 상태, HP 는 물건 쪽에 있어 그대로다.
 *             감정한 문서는 고르는 목록에 나오지 않는다
 */
(function (root) {
  'use strict';
  const LABEL = '모험용';
  // 공용 고르는 창의 종류 → [자료 분류, 고르는 항목으로 바꾸기]. 새 종류의 모험 요소가 생기면 여기에 한 줄을 더한다
  const PICK = { background: ['backgrounds', d => PF2eBg.backgroundToLegacy(d)] };

  const is = d => !!(d && d._gm);
  const isMaster = () => typeof _isGM !== 'undefined' && !!_isGM;
  const docs = cat => isMaster() ? PF2eData.adventureDocs(cat).filter(d => !d._known) : [];
  const all = cat => PF2eData.whole(cat).filter(is);
  const docOf = item => { const d = item && PF2eData.ref('equipment', item.slug || (item.system && item.system.slug) || item.id); return is(d) ? d : null; };

  // ── 고르는 창 ──
  // 마스터만 보는 목록과 설명에는 진짜 이름만 적는다. 주는 물건 자체에는 보이는 이름이 들어간다
  const asTrue = (item, d) => { const k = d && d._true && PF2eData.ref('equipment', d.system.slug + '-known'); return k ? { ...item, ...(item.slug ? { ...PF2eEquip.brief(k), slug: item.slug } : { ...PF2eEquip.toLegacy(k), id: item.id }) } : item; };
  const items = () => docs('equipment').map(d => asTrue(PF2eEquip.brief(d), d));
  const forMaster = item => asTrue(item, isMaster() && docOf(item));
  const runes = () => docs('equipment').filter(d => d._rune).map(d => ({ ...PF2eEquip.toLegacy(d), ..._runeFields(d._rune) }));
  const options = type => PICK[type] ? docs(PICK[type][0]).map(PICK[type][1]) : [];

  // 효과 줄(_effects_rows). 모양은 effects_db.js 와 같고, getEffectRows 가 그 표에 없는 것만 여기서 찾는다
  const effects = slug => { for (const [cat] of Object.values(PICK)) { const d = PF2eData.ref(cat, slug); if (is(d) && d._effects_rows) return d._effects_rows; } return []; };

  // ── 진짜 이름(마스터 화면에서만 값이 있다) ──
  const trueName = item => { const d = isMaster() && docOf(item); return (d && d._true) || ''; };
  const names = item => { const d = isMaster() && docOf(item); return d && d._true ? [d.name_ko, d._true] : []; };      // 검색은 두 이름 모두로

  // ── 감정 ──
  const SEEN = ['id', 'name_ko', 'name_en', 'desc', '_desc', 'traits', 'level', 'price', 'rarity'];      // 문서마다 다른 것. 나머지 수치는 물건에 있던 대로 둔다
  const other = e => { const d = e && !e._isRune && docOf(e._data); return d ? PF2eData.ref('equipment', d._known || d.system.slug + '-known') : null; };
  const swap = (data, to) => { const o = { ...data }; for (const k of SEEN) if (to[k] !== undefined) o[k] = to[k]; return o; };
  // 정보 창의 설명 아래에 붙는 마스터 메모. 가진 물건(ref)에만 나온다
  function callout(ref) {
    const e = isMaster() && ref ? GearUses.at(ref) : null, to = other(e); if (!to) return '';
    const known = is(to) && !to._known, l = PF2eEquip.toLegacy(to);           // known: 이미 감정했다(to 는 감정 전 문서)
    const btn = `<div class="use-bar"><button type="button" class="use-btn" data-identify="${ref}" onclick="event.stopPropagation();PFAdventure.identify('${ref}')">${known ? '감정 취소' : '감정'}</button></div>`;
    if (known) return `<div class="gm-note"><div>감정 전 이름: ${l.name_ko}</div>${btn}</div>`;
    return `<div class="gm-note"><div class="modal-detail-title">${rarName('equipment', l, l.name_ko)}</div><div class="modal-detail-en">${l.name_en}</div>${btn}`
      + `<div class="gm-note-tags">${(l.traits || []).map(t => traitTag(t)).join('')}</div><div class="modal-detail-desc">${formatDescActions(enrichRawDesc(l.desc), l)}</div></div>`;
  }
  // 감정하거나 되돌린다. 물건과 무기 카드, 든 방패, 입은 갑옷의 이름을 함께 바꾼다
  function identify(ref) {
    const e = isMaster() ? GearUses.at(ref) : null, to = other(e); if (!to) return;
    const l = PF2eEquip.toLegacy(to), was = e._data.name_ko, at = ref[0] === 'e' ? Number(ref.slice(1)) : -1;
    if (e.name === was) e.name = l.name_ko;
    e._data = swap(e._data, l);
    for (const w of at < 0 ? [] : state.weapons.filter(w => w._fromEquip === at)) { if (w.name === was) w.name = l.name_ko; if (w._dbData) { w._dbData = swap(w._dbData, l); w.traits = (l.traits || []).join(', '); } }
    if (at >= 0 && e._equipped && ['armor', 'shield'].includes(e._type)) { const n = document.getElementById(e._type + '-name'); if (n && n.value === was) n.value = l.name_ko; }
    renderEquip(); renderContainers(); renderWeapons(); renderArmorCard(); renderShieldCard(); renderSpareDefense(); recalcAll(); save();
    if (modalType === 'info' && !document.getElementById('modal-overlay').classList.contains('hidden')) GearUses.info(ref);
    else document.querySelector(`.equip-card[data-ref="${ref}"] .equip-card-main`)?.click();   // 목록에서 펼쳐 보던 설명을 다시 편다
  }

  // ── Foundry 와 주고받기: 모험 요소는 한국어 이름으로 찾는다. Foundry 에서는 식별값이 없거나 바탕 무기의 것(longsword)이다 ──
  const exportName = d => is(d) ? d.name_ko : '';     // 미감정이면 미감정 이름이 나간다. 임포터가 어느 이름과 맞는지 보고 감정 상태를 정한다
  const byName = (cat, name) => all(cat).find(d => d.name_ko === name) || null;     // 미감정 이름이면 감정 전 문서, 진짜 이름이면 감정한 문서

  root.PFAdventure = { LABEL, is, items, forMaster, names, runes, options, effects, trueName, callout, identify, exportName, byName };
})(typeof window !== 'undefined' ? window : globalThis);
