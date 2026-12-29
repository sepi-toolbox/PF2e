/* cs_pf2e_anc.js — 혈통(Ancestry)/유산(Heritage) ACCESS 어댑터 (P4 파일럿)
 * FVTT ancestries.base(50) + heritages.base(322) ⊕ 한글 OVERLAY → 빌더가 쓰는 레거시 형태로 노출.
 * 유산 효과는 계산 코어(core/pf_core.js)로 유산이 있을 때와 없을 때를 내어 그 차이를 getHeritageEffects 형태로 옮긴다.
 * 의존: cs_pf2e.js(PF2eData), 계산 코어. DOM 무관(데이터 백본). 배선은 cs_modal/cs_calc/cs_save.
 * 설계: dev/FVTT_NATIVE_REBASE.md §5 P4. 레거시 ANCESTRIES/HERITAGE_DB는 미준비 시 폴백.
 */
(function (root) {
  'use strict';
  const isNode = typeof window === 'undefined';
  const PF = root.PF2eData || (isNode ? require('/tmp/PF2e-publish/dev/cs_pf2e.js') : null);

  let _ready = false;
  let _sense = null;   // creatures/_glossary.ko.json.sense
  let _langGloss = null;   // creatures/_glossary.ko.json.language (언어 slug→한글, 시스템 용어 단일 소스)
  let _loreGloss = null;   // creatures/_glossary.ko.json.lore (지식 주제 영문→한글)
  let _ancIndex = null, _herIndex = null;  // slug → 레거시 객체
  let _ancList = null, _herList = null;

  // ── 글로서리 ──
  const SIZE_KO = { tiny: '초소형', sm: '소형', med: '중형', lg: '대형', huge: '거대형', grg: '초대형' };
  // FVTT vision/sense slug → 레거시 vision id (cs_data VISION_DEFS)
  const VISION_MAP = { 'low-light-vision': 'low-light', 'low-light': 'low-light', 'darkvision': 'darkvision', 'greater-darkvision': 'greater-darkvision', 'normal': 'none', '': 'none' };
  const VISION_RANK = { none: 0, 'low-light': 1, darkvision: 2, 'greater-darkvision': 3 };
  function _traitKo(slug) { return PF.traitKo(slug); }  // 공용 글로서리(cs_pf2e.js) 단일 소스로 위임
  function _sizeKo(sz) { return SIZE_KO[sz] || '중형'; }
  function _senseKo(slug) { return (_sense && _sense[slug]) || slug; }
  function _languageKo(slug) { return (PF.worldLang && PF.worldLang(slug)) || (_langGloss && _langGloss[slug]) || slug; }
  function _loreKo(name) {
    if (!name || !_loreGloss) return name;
    const key = String(name).replace(/\s*Lore\b.*$/i, '').trim();   // "Warfare Lore"·"Warfare" 모두 허용
    return _loreGloss[key] || _loreGloss[name] || name;
  }
  function _dmgKo(slug) { return (PF.glossary().damageType || {})[slug] || slug; }
  function _slugify(s) { return String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }

  // ── 초기화 ──
  // store/_glossary(traits/damageType)는 PF 공용 로더로 이관. 여기선 creatures/_glossary.ko(감각/언어/지식)만 로드.
  function _loadGlossariesSync() {
    if (!isNode) return;
    const fs = require('fs');
    for (const p of ['data/creatures/_glossary.ko.json', 'dev/data/creatures/_glossary.ko.json']) { try { const g = JSON.parse(fs.readFileSync(p, 'utf8')) || {}; _sense = g.sense; _langGloss = g.language; _loreGloss = g.lore; break; } catch (e) {} }
    _sense = _sense || {}; _langGloss = _langGloss || {}; _loreGloss = _loreGloss || {};
  }
  async function _loadGlossariesAsync(ver) {
    const q = ver ? ('?v=' + ver) : '';
    try { const r = await fetch('data/creatures/_glossary.ko.json' + q); const g = await r.json(); _sense = g.sense; _langGloss = g.language; _loreGloss = g.lore; } catch (e) { _sense = {}; _langGloss = {}; _loreGloss = {}; }
    _sense = _sense || {}; _langGloss = _langGloss || {}; _loreGloss = _loreGloss || {};
  }

  async function init(ver) {
    if (_ready) return;
    if (isNode) { PF.loadCategorySync('ancestries'); PF.loadCategorySync('heritages'); _loadGlossariesSync(); }
    else { await Promise.all([PF.loadCategory('ancestries'), PF.loadCategory('heritages'), PF.loadGlossary(ver), _loadGlossariesAsync(ver)]); }
    _buildIndexes();
    _ready = true;
  }
  function ready() { return _ready; }

  function _buildIndexes() {
    _ancIndex = new Map(); _herIndex = new Map(); _ancList = []; _herList = [];
    const seenA = new Set(), seenH = new Set();
    for (const doc of PF.all('ancestries')) {
      const slug = doc.system && doc.system.slug; if (!slug || seenA.has(slug)) continue; seenA.add(slug);
      const leg = ancestryToLegacy(doc); _ancIndex.set(slug, leg); _ancList.push(leg);
    }
    for (const doc of PF.all('heritages')) {
      const slug = doc.system && doc.system.slug; if (!slug || seenH.has(slug)) continue; seenH.add(slug);
      const leg = heritageToLegacy(doc); _herIndex.set(slug, leg); _herList.push(leg);
    }
    _ancList.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko'));
    _herList.sort((a, b) => (a.name_ko || '').localeCompare(b.name_ko || '', 'ko'));
  }

  // ── 혈통 → 레거시 ANCESTRIES 형태 ──
  function ancestryToLegacy(doc) {
    const s = doc.system || {};
    // 부스트/결함 = store 네이티브 4컬럼 단일소스(build_boosts.mjs 베이크). system.boosts 직접 파싱 폐기.
    const boosts = (doc.boost_fixed || []).slice();          // 고정 부스트(항상 적용)
    const free_boosts = doc.boost_free || 0;                 // 자유 부스트 개수
    const boost_choices = (doc.boost_choice && doc.boost_choice.length) ? [doc.boost_choice.slice()] : []; // 택1 풀(≤1그룹)
    const flaws = (doc.boost_flaws || []).slice();           // 고정 결함
    const flaw_choices = []; const free_flaws = 0;           // 측정상 종족 결함은 고정뿐(호환 필드 유지)
    const vision = VISION_MAP[s.vision] != null ? VISION_MAP[s.vision] : (s.vision || 'none');
    const langs = (s.languages && s.languages.value) || [];
    const addl = s.additionalLanguages || {};
    // grantWeapon: 내장 items 중 무기형(슬러그) — 표시용(무료 획득)
    let grantWeapon;
    for (const k of Object.keys(s.items || {})) { const it = s.items[k]; const sl = _slugify(it && it.name); if (sl) { grantWeapon = sl; break; } }
    return {
      id: doc.system.slug, name: PF.nameKo(doc), en: doc.name_en || doc.name,
      hp: s.hp || 0, size: _sizeKo(s.size), speed: (typeof s.speed === 'number' ? s.speed : (s.speed && s.speed.value) || 25),
      boosts, flaws, boost_choices, flaw_choices, free_boosts, free_flaws,
      // self-slug를 트레잇에 항상 포함 → 혈통 재주/선행조건/시야 게이팅이 self-멤버십으로 매칭(FVTT 일부 doc이 self-slug 누락: dragonet/poppet/fleshwarp)
      traits: [...new Set([doc.system.slug, ...((s.traits && s.traits.value) || [])])].map(_traitKo),
      vision, languages: langs.slice(), bonusLangs: addl.count || 0,
      desc: PF.enrichDesc(PF.descKo(doc) || ''), features: [], grantWeapon,
      rarity: (s.traits && s.traits.rarity) || 'common',
      img: doc.img || null, _fvtt: true, _doc: doc,
    };
  }

  // ── 유산 → 레거시 HERITAGE_DB 형태 (효과는 RE 엔진으로 on-demand 계산) ──
  function heritageToLegacy(doc) {
    const s = doc.system || {};
    return {
      id: doc.system.slug, name_ko: PF.nameKo(doc), name_en: doc.name_en || doc.name,
      ancestry: (s.ancestry && s.ancestry.slug) || null,
      summary: PF.enrichDesc(PF.descKo(doc) || ''),
      rarity: (s.traits && s.traits.rarity) || 'common',
      img: doc.img || null, _fvtt: true, _reEffects: true, _doc: doc,
    };
  }

  // ── 유산 효과: system.rules → getHeritageEffects 형태 (cs_calc) ──
  // ctx = { level, abilities:{str..cha mod}, ancestrySlug, ancestryTraits, choices:{flag:value} }
  function heritageEffects(herDoc, ctx) {
    ctx = ctx || {};
    const Core = root.PFCore || (isNode ? require('/tmp/PF2e-publish/dev/core/pf_core.js') : null), Doc = root.PFDoc || (isNode ? require('/tmp/PF2e-publish/dev/core/pf_doc.js') : null);
    if (!Core || !Doc || !herDoc) return {};
    // 계산 코어로 "이 유산이 있을 때"와 "없을 때"를 내어 그 차이를 옛 빌더가 읽는 모양으로 옮긴다.
    const slug = herDoc.system.slug;
    const mk = h => { const d = Doc.empty(); d.build.level = ctx.level || 1; d.build.ancestry = ctx.ancestrySlug || null; d.build.heritage = h; if (h && ctx.choices) d.build.choices[slug] = Object.assign({}, ctx.choices); return d; };
    let S1, S0; try { S1 = Core.derive(mk(slug)); S0 = Core.derive(mk(null)); } catch (e) { return {}; }
    const out = {};
    // 감각: vision형은 vision으로 승격, 그 외는 extraSenses(한글)
    const had = new Set(S0.senses.map(x => x.type));
    for (const sn of S1.senses) {
      if (had.has(sn.type)) continue;
      const sl = sn.type;
      if (VISION_MAP[sl] && VISION_MAP[sl] !== 'none') {
        const cand = VISION_MAP[sl];
        if (!out.vision || (VISION_RANK[cand] || 0) > (VISION_RANK[out.vision] || 0)) out.vision = cand;
      } else {
        out.extraSenses = (out.extraSenses ? out.extraSenses + ', ' : '') + _senseKo(sl);
      }
    }
    // 부여 재주·무기·기술 훈련 (유산이 있어서 생긴 것)
    const before = new Set(S0.items.map(i => i.type + ':' + i.slug));
    const added = S1.items.filter(i => i.slug !== slug && !before.has(i.type + ':' + i.slug));
    const feats = added.filter(i => i.type === 'feat');
    if (feats.length) out.grantFeats = feats.map(i => i.slug);
    for (const k of Object.keys(S1.skills)) if ((S1.skills[k].rank || 0) >= 1 && !(S0.skills[k] && S0.skills[k].rank >= 1)) (out.grantSkills = out.grantSkills || []).push(k);
  // 다재다능/혼합 혈통(base 혈통 없음: 네피림·담피르·체인질링·아이우바린 등): 유산 자체의 계보(lineage)
    //   트레잇을 extraFeats로 노출 → filterFeats의 혈통 재주 풀(_ancestryTraits)에 합류해 계보 재주가
    //   재주 선택 목록에 뜨고, "아무 X 계보 재주" 선행조건도 매칭된다(3곳 소비처 단일 소스).
    const _hs = herDoc.system || {};
    if (!(_hs.ancestry && _hs.ancestry.slug)) {
      const _tv = (_hs.traits && _hs.traits.value) || [];
      if (_tv.length) out.extraFeats = _tv.map(_traitKo);
    }
    return out;
  }

  // ── 조회 API ──
  function ancestryList() { return _ancList ? _ancList.slice() : []; }
  function heritageList() { return _herList ? _herList.slice() : []; }
  // 닫힌 책에서 이미 고른 항목(목록에는 안 나온다). 못 찾은 것도 기억해 다시 찾지 않는다.
  const _closedMemo = new Map();
  function _closed(key, cat, conv) { const k = cat + '|' + key; if (!_closedMemo.has(k)) { const d = key && PF.closed ? PF.closed(cat, key) : null; _closedMemo.set(k, d && d.system && d.system.slug ? conv(d) : null); } return _closedMemo.get(k); }
  function getAncestryLegacy(slug) { return _ancIndex ? _ancIndex.get(slug) || _closed(slug, 'ancestries', ancestryToLegacy) : null; }
  function getHeritageLegacy(slug) { return _herIndex ? _herIndex.get(slug) || _closed(slug, 'heritages', heritageToLegacy) : null; }
  function ancestryDocOf(legacy) { return (legacy && legacy._doc) || (legacy && (PF.get('ancestries', legacy.id) || PF.closed('ancestries', legacy.id))) || null; }

    // 전 카탈로그 로드 후 재열거 — init 시점에 타 카테고리 미로드로 enrichDesc @link가 영문 스냅샷된 캐시를 정본 한글로 재생성
  function rebuild() { if (_ready) _buildIndexes(); }
const API = {
    init, ready, rebuild, ancestryList, heritageList, getAncestryLegacy, getHeritageLegacy,
    ancestryToLegacy, heritageToLegacy, heritageEffects, ancestryDocOf,
    _glossary: { sizeKo: _sizeKo, senseKo: _senseKo, languageKo: _languageKo, loreKo: _loreKo, traitKo: _traitKo, dmgKo: _dmgKo, VISION_MAP },
  };
  root.PF2eAnc = API;
  if (isNode && typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
