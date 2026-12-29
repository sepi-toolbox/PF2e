/* cs_pf2e_feat.js — 재주(Feat) ACCESS 어댑터 (P4, 최대 엔티티)
 * FVTT feats.base(7398) ⊕ 한글 OVERLAY → 빌더 재주풀 단일 소스 + RE 자동화.
 * 정책: 재주 카탈로그는 FVTT 단일 소스, 효과는 effects_db(getEffectRows), 선행조건은 prereqs_db.
 * 교차참조 핵심: GrantItem(재주→재주/주문) RE 해소(getByUuid) + 선행조건 feat-name 매칭(getFeat 병합).
 * 의존: cs_pf2e.js(PF2eData). DOM 무관.
 */
(function (root) {
  'use strict';
  const isNode = typeof window === 'undefined';
  const PF = root.PF2eData || (isNode ? require('/tmp/PF2e-publish/dev/cs_pf2e.js') : null);

  let _ready = false, _index = null, _list = null;

  // FVTT category → 레거시 category. 빌더 무관 카테고리는 제외.
  const CAT_MAP = { class: 'class', ancestry: 'ancestry', skill: 'skill', general: 'general', classfeature: 'feature', ancestryfeature: 'feature', bonus: 'general' };
  // 클래스 소속 = FVTT 트레잇(영문 slug). 클래스 재주 필터가 category(레거시=classid)와 함께 이걸로도 매칭 → 소스 무관 통일.
  // 다중클래스 재주(공유 스펠셰이프 등)는 슬러그 여러 개 → 단일 category로 불가능한 케이스까지 커버.
  const CLASS_SLUGS = new Set(['alchemist','animist','barbarian','bard','champion','cleric','commander','druid','exemplar','fighter','guardian','gunslinger','inventor','investigator','kineticist','magus','monk','necromancer','oracle','psychic','ranger','rogue','runesmith','sorcerer','summoner','swashbuckler','thaumaturge','witch','wizard']);
  const SKIP = new Set(['deityboon', 'pfsboon', 'curse', 'calling', 'kingdom-feature', 'kingdom-activity', 'kingdom-feat', 'army-war-action', 'army-tactic']);
  const VISION_MAP = { 'low-light-vision': 'low-light', 'low-light': 'low-light', darkvision: 'darkvision', 'greater-darkvision': 'greater-darkvision' };
  const VISION_RANK = { none: 0, 'low-light': 1, darkvision: 2, 'greater-darkvision': 3 };

  function _traitKo(slug) { return PF.traitKo(slug); }  // 공용 글로서리(cs_pf2e.js) 단일 소스로 위임
  function _dmgKo(slug) { return (PF.glossary().damageType || {})[slug] || slug; }
  function _senseKo(slug) { return (root.PF2eAnc && root.PF2eAnc._glossary) ? root.PF2eAnc._glossary.senseKo(slug) : slug; }

  async function init() {
    if (_ready) return;
    if (isNode) { PF.loadCategorySync('feats'); }
    else await Promise.all([PF.loadCategory('feats'), PF.loadGlossary()]);
    _build();
    _ready = true;
  }
  function ready() { return _ready; }

  function _legacyCat(doc) {
    const s = doc.system || {};
    const traits = (s.traits && s.traits.value) || [];
    if (traits.includes('archetype') || traits.includes('dedication')) return 'archetype';
    return CAT_MAP[s.category] || null;
  }

  function _build() {
    _index = new Map(); _list = [];
    const seen = new Set();
    for (const doc of PF.all('feats')) {
      const s = doc.system || {}; const slug = s.slug; if (!slug || seen.has(slug)) continue;
      if (SKIP.has(s.category)) continue;
      const cat = _legacyCat(doc); if (!cat) continue;
      seen.add(slug);
      const leg = featToLegacy(doc, cat); _index.set(slug, leg); _list.push(leg);
    }
  }

  function _prereqText(doc) {
    const v = ((doc.system || {}).prerequisites || {}).value || [];
    return v.map(x => (x && x.value) || x).filter(Boolean).join(', ');
  }

  function featToLegacy(doc, cat) {
    const s = doc.system || {};
    cat = cat || _legacyCat(doc) || 'general';
    const traitsV = (s.traits && s.traits.value) || [];
    const isAuto = (s.category === 'classfeature' || s.category === 'ancestryfeature');
    const clsSlugs = traitsV.filter(t => CLASS_SLUGS.has(t));  // 클래스 소속(영문 slug) — 필터 통일용
    return {
      id: s.slug, name_ko: PF.nameKo(doc), name_en: doc.name_en || doc.name,
      aliasSlug: s.fvttSlug || undefined,   // 같은 이름의 클래스 특성과 겹쳐 slug 를 달리한 재주: 원래 slug(선행조건이 가리키는 이름)
      category: cat, feat_level: (s.level && s.level.value) || 0,
      _classSlugs: clsSlugs.length ? clsSlugs : undefined,
      traits: traitsV.map(_traitKo), traitSlugs: traitsV.slice(), rarity: (s.traits && s.traits.rarity) || 'common',
      prerequisites: _prereqText(doc),
      desc: PF.enrichDesc(PF.descKo(doc) || ''),
      acquisition: isAuto ? 'auto' : 'selectable',
      actionType: (s.actionType && s.actionType.value) || null,
      actions: (s.actions && s.actions.value) != null ? s.actions.value : null,
      // 여러 번 고를 수 있는 재주: 원본의 maxTakable(null = 제한 없음, 숫자 = 그 횟수까지). 본문 문구로 찾던 옛 판정은 번역 문구가 바뀌어 하나도 못 잡았다.
      maxTakable: s.maxTakable === null ? Infinity : (s.maxTakable > 1 ? s.maxTakable : 1),
      repeatable: s.maxTakable === null || s.maxTakable > 1,
      img: doc.img || null, _fvtt: true, _reEffects: true, _doc: doc,
    };
  }


  // 전 FVTT 재주(카테고리 필터 통과분). 재주풀 단일 소스.
  function featList() { return _list ? _list.slice() : []; }
  // 닫힌 책에서 이미 고른 항목(목록에는 안 나온다). 못 찾은 것도 기억해 다시 찾지 않는다.
  const _closedMemo = new Map();
  function _closed(key, cat, conv) { const k = cat + '|' + key; if (!_closedMemo.has(k)) { const d = key && PF.closed ? PF.closed(cat, key) : null; _closedMemo.set(k, d && d.system && d.system.slug ? conv(d) : null); } return _closedMemo.get(k); }
  function getFeatLegacy(key) {
    if (!_index) return null;
    if (_index.has(key)) return _index.get(key);
    key = PF.alias('feats', key); if (_index.has(key)) return _index.get(key);
    const lc = String(key || '').toLowerCase();
    // 저장된 이름 「한글 (English)」은 영어 이름으로 찾는다. 한글 이름은 번역을 고치면 바뀌고, 서로 다른 재주가 같은 한글 이름을 쓴 적도 있다.
    //   영어 이름에 괄호가 든 것(Animal Companion (Ranger))도 있으므로 끝이 " (영어 이름)" 인지로 보고, 여럿이면 긴 이름·고를 수 있는 재주를 앞세운다.
    if (lc.charAt(lc.length - 1) === ')') {
      let best = null;
      for (const f of _list) { const en = (f.name_en || '').toLowerCase(); if (!en || !lc.endsWith(' (' + en + ')')) continue;
        if (!best || en.length > (best.name_en || '').length || (en.length === (best.name_en || '').length && best.acquisition === 'auto' && f.acquisition !== 'auto')) best = f; }
      if (best) return best;
    }
    // 이름이 같은 것이 둘이면(일반 재주 「방패 막기」와 클래스 특성 「방패 막기」) 고를 수 있는 재주를 앞세운다 — 계산 코어(pf_doc.featByEn)와 같은 규칙
    let auto = null;
    for (const f of _list) { if ((f.name_en || '').toLowerCase() === lc || f.name_ko === key) { if (f.acquisition !== 'auto') return f; if (!auto) auto = f; } }
    return auto || _closed(key, 'feats', d => { const c = SKIP.has(d.system.category) ? null : _legacyCat(d); return c ? featToLegacy(d, c) : null; });
  }

    // 전 카탈로그 로드 후 재열거 — init 시점에 타 카테고리 미로드로 enrichDesc @link가 영문 스냅샷된 캐시를 정본 한글로 재생성
  function rebuild() { if (_ready) _build(); }
const API = { init, ready, rebuild, featList, getFeatLegacy, featToLegacy };
  root.PF2eFeat = API;
  if (isNode && typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
