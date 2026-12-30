/* cs_pf2e.js — FVTT-Native 재기반 ACCESS 코어 (P1)
 * BASE(영문 FVTT 구조) ⊕ OVERLAY(한글 텍스트) 조인 + predicate/roll-option 평가기.
 * 브라우저(fetch) / Node(fs) 양쪽 동작. 상위 레이어(RE 엔진/빌더 어댑터)가 이 모듈만 통해 데이터 접근.
 * 설계: dev/FVTT_NATIVE_REBASE.md
 */
(function (root) {
  'use strict';
  const isNode = typeof window === 'undefined';
  // 데이터 디렉토리: 기본 'data/...'(운영 시트 기준). 다른 폴더(예: builder/)에서 로드 시
  // window.PF2eDataConfig = {dataRoot:'../data'} 로 override (하위호환 — 미설정 시 기존 동작).
  const _cfg = (!isNode && root.PF2eDataConfig) || {};
  const _dataRoot = _cfg.dataRoot || 'data';
  const STORE_DIR = _cfg.storeDir || (_dataRoot + '/store'); // 단일 소스(materialized: 기계데이터 + 한글 baked)
  const BASE_DIR = _cfg.baseDir || (_dataRoot + '/base');    // (레거시, store 전환으로 미사용)
  const OVL_DIR = _cfg.ovlDir || (_dataRoot + '/overlay');   // (레거시, store 전환으로 미사용)
  const OVR_DIR = _cfg.ovrDir || (_dataRoot + '/override'); // L3 OVERRIDE(관리툴 편집본, 최종 적용)

  // 비크리처 카테고리(단일 파일). 크리처는 별도(팩 분할 + _index).
  const CATEGORIES = ['equipment', 'spells', 'feats', 'actions', 'backgrounds',
    'deities', 'heritages', 'ancestries', 'conditions', 'classes', 'effects'];

  // ── 정본(보유 룰북) 필터 ── data/derived/allowed_content.json.
  //   FVTT store에는 보유 안 한 서적(AP·Lost Omens·G&G 등) 콘텐츠가 섞여 있음 → 보유 6권 소속만 유지.
  //   store 원본 불변(되돌림 가능): 로드 시점에 제외. publication.title이 허용목록이면 유지, 아니면 제외.
  //   단 FVTT가 룰북 수록 항목을 타 서적으로 오태깅(신격=Divine Mysteries)하면 rescue 로스터(이름)로 구제.
  //   자동화층(effects)·공용 글로서리는 필터 대상 아님(콘텐츠 카탈로그만). content catalog만 여기 나열.
  const FILTER_CATS = new Set(['equipment', 'spells', 'feats', 'actions', 'backgrounds', 'deities', 'heritages', 'ancestries', 'conditions', 'classes']);
  let _allowed = null;
  function _prepAllowed(j) {
    j = j || {};
    const books = new Set(j.allowed_books || []);
    const rescue = {};
    for (const cat in (j.rescue || {})) rescue[cat] = new Set(j.rescue[cat] || []);
    return { books, rescue, enabled: books.size > 0, extra: new Set(), adv: new Set() };
  }
  // 마스터가 GM 로비 「공개할 책」에서 더 연 책(코어 6권은 늘 열려 있다)
  // 레거시 = 리마스터 전 판본. 끄면(처음 값) 연 책에서도 리마스터 자료만, 켜면 모든 책의 자료를 전부 보여 준다(설정 → 플레이어 설정)
  function _isLegacy(d) { return (((d.system || {}).publication) || {}).remaster === false; }
  function _setLegacy(a, on) { a.legacy = !!on; return a; }
  function _openBooks(a, list) { for (const t of (Array.isArray(list) ? list : [])) if (typeof t === 'string' && t && !a.books.has(t)) a.extra.add(t); return a; }
  function _ensureAllowedSync() {
    if (_allowed) return _allowed;
    if (isNode) _setWorld(_readJSON(`${_dataRoot}/derived/world_dnd.json`), process.env.PF_WORLD === 'dnd');
    _allowed = _openBooks(_prepAllowed(isNode ? _readJSON(`${_dataRoot}/derived/allowed_content.json`) : null), isNode && process.env.PF_BOOKS ? process.env.PF_BOOKS.split('|') : []); return _setLegacy(_allowed, isNode && process.env.PF_LEGACY === '1');
  }
  let _allowedP = null;
  function loadAllowed() {      // 책 목록과 세계 설정은 한 번만 읽는다(여러 카테고리가 동시에 부른다)
    if (_allowed) return Promise.resolve(_allowed);
    if (!_allowedP) _allowedP = Promise.all([_fetchJSON(`${_dataRoot}/derived/allowed_content.json?v=1.05`), _fetchJSON(`${_dataRoot}/derived/world_dnd.json?v=1.05`).catch(() => null),
      (typeof window !== 'undefined' && typeof window.PF2eBooksFetcher === 'function') ? window.PF2eBooksFetcher().catch(() => null) : null]).then(([j, w, set]) => {
        set = Array.isArray(set) ? { open: set } : (set || {}); _setWorld(w, set.world === 'dnd');
        const a = _setLegacy(_openBooks(_prepAllowed(j), set.open), set.legacy); a.adv = new Set(set.adv || []); return (_allowed = a); }).catch(e => { _allowedP = null; throw e; });
    return _allowedP;
  }
  // 이름을 바꾸기 전의 한글 이름(검색용). data/derived/old_names.json — 생성: tools/derive/old_names.mjs
  let _oldNames = null, _oldNamesP = null;
  function loadOldNames() {
    if (_oldNames || _oldNamesP || isNode) return _oldNamesP;
    _oldNamesP = _fetchJSON(`${_dataRoot}/derived/old_names.json?v=1.05`).then(j => { _oldNames = j || {}; }).catch(() => { _oldNames = {}; });
    return _oldNamesP;
  }
  function oldNameOf(nameEn) { return (_oldNames && nameEn && _oldNames[String(nameEn).toLowerCase()]) || ''; }
  // ---- 디앤디 모드(세션별, GM 로비): 규칙·수치는 그대로 두고 이름·서술만 포가튼 렐름으로 보여 준다 ----
  //   자료 = data/derived/world_dnd.json(생성: tools/derive/build_world_dnd.mjs). 원본 자료와 저장된 캐릭터는 바뀌지 않는다.
  //   자료는 늘 읽어 둔다: 모드를 꺼도 디앤디 신격을 고른 캐릭터가 그대로 있어야 한다(닫힌 책과 같은 취급).
  let _world = null, _worldOn = false, _worldRe = null, _worldNameRe = null;
  const _JOSA = '이라면|라면|이라는|라는|이라고|라고|으로|로|이나|나|이며|며|이|가|을|를|은|는|과|와';
  function _setWorld(j, on) {
    _world = j || null; _worldOn = !!(on && _world); if (!_worldOn) return;
    const re = keys => new RegExp('(?<![가-힣])(' + keys.slice().sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(</span>)?(?:(' + _JOSA + ')(?=(?:의|는|도|만|부터)?(?![가-힣]))|(?=$|[^가-힣]|(?:의|이|가|을|를|은|는|과|와|에|에서|에게|로|으로|도|만|나|이나|들|처럼|같은|보다|까지|부터|일|였|이었|이란|란|조차)))', 'g');
    _worldRe = re(Object.keys(_world.words)); _worldNameRe = re(_world.names);
    if (typeof LANGUAGES !== 'undefined') for (const l of LANGUAGES) { const n = _world.languages[l.id]; if (n && n !== l.name_ko) { l.old_ko = l.name_ko; l.name_ko = n; } }
    if (typeof TRAIT_DB !== 'undefined') for (const t of TRAIT_DB) { t.name_ko = worldName(t.name_ko); if (t.desc) t.desc = worldText(t.desc); }
  }
  function _swap(s, re) { return !_worldOn || typeof s !== 'string' ? s : s.replace(re, (m, k, tag, jp) => { const v = _world.words[k]; return v + (tag || '') + (jp ? _josaFor(v, jp) : ''); }); }
  function worldText(s) { return _swap(s, _worldRe); }
  function worldName(s) { return _swap(s, _worldNameRe); }
  function worldRows(o) { if (!_worldOn || !o || typeof o !== 'object') return o; for (const k in o) { if (typeof o[k] === 'string') { if (/[가-힣]/.test(o[k]) && !/^(id|slug)$/.test(k)) o[k] = worldText(o[k]); } else worldRows(o[k]); } return o; }
  function worldLang(slug) { return (_worldOn && _world.languages[slug]) || null; }
  function world() { return _worldOn ? 'dnd' : ''; }
  // 디앤디 신격 = 짝이 되는 신격의 문서를 베끼고 이름·서술만 바꾼 것
  function _worldDocs(cat, raw) {
    if (cat !== 'deities' || !_world) return raw;
    const m = new Map(raw.map(d => [_slugOf(d), d]));
    return raw.concat(_world.deities.map(w => { const s = m.get(w.source); return s && Object.assign({}, s, { _id: w.id, name: w.name_en, name_en: w.name_en, name_ko: w.name_ko, _desc_ko: w.desc, _desc_en: `<p><strong>Title</strong> ${w.title}</p>`, img: 'systems/pf2e/icons/default-icons/deity.svg', _world: 'dnd', system: Object.assign({}, s.system, { slug: w.id }) }); }).filter(Boolean));
  }
  function _worldHides(cat, d) {
    if (d._world) return !_worldOn;
    if (!_worldOn) return false;
    if (cat === 'deities') return true;
    const s = d.system || {}, h = _world.hide;
    if (cat === 'ancestries') return h.includes(s.slug);
    if (cat === 'heritages') return !!(s.ancestry && h.includes(s.ancestry.slug));
    if (cat === 'feats') return ((s.traits && s.traits.value) || []).some(t => h.includes(t));
    return false;
  }
  function _josaFor(name, p) {
    const c = String(name).replace(/<[^>]*>/g, '').trim().slice(-1).charCodeAt(0); if (!(c >= 0xAC00 && c <= 0xD7A3)) return p;
    const jong = (c - 0xAC00) % 28, P = [['이', '가'], ['을', '를'], ['은', '는'], ['과', '와'], ['이나', '나'], ['이며', '며'], ['이라면', '라면'], ['이라는', '라는'], ['이라고', '라고']].find(x => x.includes(p));
    if (P) return jong ? P[0] : P[1];
    return p === '으로' || p === '로' ? (jong && jong !== 8 ? '으로' : '로') : p;
  }
  function _pubOf(d) {
    const s = d.system || {}; const p = s.publication || {};
    let t = p.title;
    if (!t) { const src = s.source; t = (src && typeof src === 'object') ? src.value : src; }
    return t || '';
  }
  function _isAllowedDoc(cat, d) {
    if (d._gm) return false;                                      // 모험 요소(cs_adventure.js): 레거시를 켜도 고르는 목록에는 없다
    if (_worldHides(cat, d)) return false;
    if (d._world) return true;
    const a = _allowed; if (!a || !a.enabled) return true;         // 미로드/비활성 = 전부 허용(안전 폴백)
    if (a.legacy || a.books.has(_pubOf(d))) return true;
    if (a.extra.has(_pubOf(d)) && !_isLegacy(d)) return true;
    const r = a.rescue[cat];
    if (r) { const nm = d.name_en || d.name; if (nm && r.has(nm)) return true; }   // 룰북 수록·오태깅 구제
    return false;
  }
  function _filterAllowed(cat, docs) {
    if (!FILTER_CATS.has(cat)) return docs;
    const a = _allowed; if (!a || !a.enabled) return docs;
    const kept = docs.filter(d => _isAllowedDoc(cat, d));
    if (!_hasExtra(a)) return kept;
    return kept.map((d, i) => [_rank(d), i, d]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]);   // 같은 이름표(slug)가 겹치면 코어, 리마스터, 레거시 순으로 이긴다
  }
  function _hasExtra(a) { return !!(a && (a.legacy || a.extra.size)); }
  function _isExtra(d) { return _hasExtra(_allowed) && !_allowed.books.has(_pubOf(d)) && (_allowed.legacy || _allowed.extra.has(_pubOf(d))); }
  function _rank(d) { return !_isExtra(d) ? 0 : _isLegacy(d) ? 2 : 1; }

  // ---- 로더 (지연, 카테고리 단위 캐시) ----
  const _baseCache = {};   // cat → array
  const _ovlCache = {};    // cat → {slug→{name,description,traits}}
  const _ovrCache = {};    // cat → {slug→{name_ko,desc_ko,...}} (L3 OVERRIDE)
  const _index = {};       // cat → Map(slug→doc) (조인 결과)
  let _localize = null;    // @Localize 사전: {PF2E.key → 한글}

  function _ensureLocalizeSync() { if (_localize) return _localize; if (isNode) _localize = _readJSON(`${_dataRoot}/derived/localize.ko.json`) || {}; return _localize; }
  async function loadLocalize() { if (_localize) return _localize; if (isNode) return _ensureLocalizeSync(); _localize = (await _fetchJSON(`${_dataRoot}/derived/localize.ko.json`)) || {}; return _localize; }

  // ---- 공용 글로서리 (data/store/_glossary.json): traits/damageType/weaponGroup/armorGroup 등 slug→한글 ----
  //   과거 어댑터(equip/feat/spell/action/anc)마다 개별 fetch(5회 중복) + 동일한 _traitKo를 각자 정의했음.
  //   → PF 단일 로더+캐시로 통합(fetch 1회). traitKo도 단일 소스. 각 어댑터는 이 API로 위임.
  let _glossary = null;
  function _ensureGlossarySync() { if (_glossary) return _glossary; if (isNode) _glossary = _worldTraits(_readJSON(`${STORE_DIR}/_glossary.json`) || { traits: {} }); return _glossary || { traits: {} }; }
  function _worldTraits(g) { if (_worldOn && g && g.traits) for (const k in g.traits) g.traits[k] = worldName(g.traits[k]); return g; }
  async function loadGlossary() { if (!_rules && !isNode) loadRules(); if (_glossary) return _glossary; if (isNode) return _ensureGlossarySync(); await loadAllowed(); _glossary = _worldTraits((await _fetchJSON(`${STORE_DIR}/_glossary.json`)) || { traits: {} }); return _glossary; }
  // 규칙 퀵레퍼런스 사전(data/derived/rules_glossary.json) — 설명문의 규칙 용어 링크(data-rule)와 툴팁이 쓴다
  let _rules = null, _rulesRe = null;
  function _setRules(j) {
    _rules = new Map(); const terms = [];
    for (const r of ((j && j.rows) || [])) { _rules.set(r.slug, r); for (const t of (r.terms || [])) terms.push([t, r.slug]); }
    terms.sort((a, b) => b[0].length - a[0].length);
    _rulesRe = terms.length ? { re: new RegExp('(?<![가-힣])(?!고양이)(' + terms.map(t => t[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?=$|[^가-힣]|(?:이|가|을|를|은|는|과|와|의|에|에서|으로|로|도|만|이나|나|이라|라|에는|에도)(?![가-힣]))', 'g'), map: new Map(terms) } : null;
    return _rules;
  }
  function _ensureRulesSync() { if (_rules) return _rules; if (isNode) return _setRules(_readJSON(`${_dataRoot}/derived/rules_glossary.json`)); return null; }
  async function loadRules() { if (_rules) return _rules; if (isNode) return _ensureRulesSync(); try { return _setRules(await _fetchJSON(`${_dataRoot}/derived/rules_glossary.json`)); } catch (e) { return null; } }
  function rule(slug) { const m = _rules || (isNode ? _ensureRulesSync() : null); return m ? (m.get(slug) || null) : null; }
  function glossary() { return _glossary || (isNode ? _ensureGlossarySync() : { traits: {} }); }  // 동기 접근자(항상 객체 반환)
  function traitKo(slug) { const g = glossary(); return (g.traits && g.traits[slug]) || slug; }

  function _readJSON(relPath) {
    if (isNode) {
      const fs = require('fs'), path = require('path');
      // dev/ 기준 상대경로 해소 (cwd가 dev 또는 repo 루트 양쪽 대응)
      const cands = [relPath, path.join('dev', relPath), path.join(__dirname, relPath)];
      for (const p of cands) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) {} }
      return null;
    }
    // 브라우저: 동기 로드 회피 → loadCategory가 async fetch 사용
    throw new Error('_readJSON sync는 Node 전용');
  }

  async function _fetchJSON(relPath) {
    const res = await fetch(relPath);
    if (!res.ok) return null;
    return res.json();
  }

  // 카테고리 로드(조인 포함). Node=동기 가능, 브라우저=async.
  function loadCategorySync(cat) {
    if (_index[cat]) return _index[cat];
    _ensureAllowedSync();
    // 단일 소스: data/store/{cat}.json (materialized — name_ko/_desc_ko 및 기계데이터 baked).
    const rawAll = _worldDocs(cat, (_readJSON(`${STORE_DIR}/${cat}.json`) || []).concat(_advOf(cat, _readJSON(ADV_FILE) || [])));
    const store = _filterAllowed(cat, rawAll);   // 보유 룰북 밖 콘텐츠 제외(정본 필터)
    _buildRef(cat, rawAll, store);
    _baseCache[cat] = store; _ovlCache[cat] = {}; _ovrCache[cat] = {};
    return _buildIndex(cat, store, {});
  }
  // 모험 요소의 자료를 읽어 분류에 붙인다. 늘 '닫힌 자료'가 되고, 어디에 어떻게 보일지는 cs_adventure.js 가 정한다
  const ADV_FILE = `${STORE_DIR}/adventure_items.json`;
  const _advOf = (cat, docs) => docs.filter(d => (d._cat || 'equipment') === cat);
  let _advP = null;        // 한 번만 읽는다(여러 분류가 함께 부른다)
  function _fetchAdventure() {
    return _advP || (_advP = (async () => {
      for (let i = 0; i < 2; i++) try { const j = await _fetchJSON(i ? ADV_FILE + '?retry=' + Date.now() : ADV_FILE); if (Array.isArray(j)) return j; } catch (e) {}
      console.warn('[모험 요소] 불러오지 못했습니다.'); return [];
    })());
  }
  // 이 세션에서 켠 모험의 것만
  function adventureDocs(cat) { const a = _allowed; return a && a.adv.size ? [...new Set((_ref[cat] || new Map()).values())].filter(d => d._gm && a.adv.has(_pubOf(d))) : []; }
  const _loadPromises = {}; // 브라우저 in-flight dedup — 동시 호출(어댑터 init + 전체 게이트)이 같은 대용량 파일을 중복 fetch하지 않게
  async function loadCategory(cat) {
    if (_index[cat]) return _index[cat];
    if (isNode) return loadCategorySync(cat);
    if (_loadPromises[cat]) return _loadPromises[cat];
    _loadPromises[cat] = _loadCategoryFetch(cat).catch(e => { delete _loadPromises[cat]; throw e; });
    return _loadPromises[cat];
  }
  async function _loadCategoryFetch(cat) {
    await loadAllowed();   // 정본 필터 목록(보유 룰북) 준비 후 로드
    loadOldNames();        // 옛 이름 표는 검색에만 쓰므로 기다리지 않는다
    const path = `${STORE_DIR}/${cat}.json`;
    let rawAll;
    const adv = _fetchAdventure();
    if (cat === 'equipment') {
      // 오류 응답이나 빈 파일을 정상 카탈로그로 캐시하면 이후 검색까지 모두 비게 된다.
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          rawAll = await _fetchJSON(attempt ? path + '?retry=' + Date.now() : path);
          if (Array.isArray(rawAll) && rawAll.length) break;
          throw new Error('장비 목록이 비어 있습니다.');
        } catch (error) {
          if (attempt) throw error;
        }
      }
    } else rawAll = (await _fetchJSON(path)) || [];
    rawAll = _worldDocs(cat, rawAll.concat(_advOf(cat, await adv)));
    const store = _filterAllowed(cat, rawAll);
    if (cat === 'equipment' && !store.length) throw new Error('장비 목록을 구성할 수 없습니다.');
    _buildRef(cat, rawAll, store);
    let merged = {};
    // L4 클라우드 override: DataManager에서 라이브 저장한 편집(Firestore) — store 위에 slug 단위로 덮음.
    // 공개 read라 로그인 불필요. 실패/미제공/느림이면 store만으로 조용히 진행(비침입).
    if (typeof window !== 'undefined' && typeof window.PF2eOverrideFetcher === 'function') {
      try { const cloud = await window.PF2eOverrideFetcher(cat); if (cloud && typeof cloud === 'object') merged = cloud; } catch (e) {}
    }
    _baseCache[cat] = store; _ovlCache[cat] = {}; _ovrCache[cat] = merged;
    return _buildIndex(cat, store, merged);
  }
  // 파일 override(a) 위에 클라우드 override(b)를 슬러그 단위 병합(b 우선). 원본 불변.
  function _mergeOvr(a, b) {
    const out = Object.assign({}, a || {});
    for (const slug in b) { out[slug] = Object.assign({}, (a && a[slug]) || {}, b[slug]); }
    return out;
  }

  function _slugOf(d) { return (d.system && d.system.slug) || d._id; }

  // 참조 전용 색인: 정본 필터가 걸러 낸 문서. 고를 수 있는 목록(all/get)에는 안 나오지만,
  // 클래스·재주가 가리키는 항목(예: 여러 클래스가 함께 쓰는 「지각 전문가」, 출처 표기는 다른 책)은 따라와야 한다.
  const _NAMED = new Set(['ancestries', 'heritages', 'feats']);   // 디앤디 모드에서 이름도 바꾸는 카테고리(모두 id로 저장된다)
  const _ref = {};         // cat → Map(slug|_id → doc)
  function _buildRef(cat, rawAll, kept) {
    const m = new Map();
    if (rawAll.length !== kept.length) {
      const keep = new Set(kept);
      for (const d of rawAll) { if (keep.has(d)) continue; if (d.name_en == null) d.name_en = d.name; if (d.name_ko == null) d.name_ko = d.name; if (_worldOn && _NAMED.has(cat)) d.name_ko = worldName(d.name_ko); const slug = _slugOf(d); if (!m.has(slug)) m.set(slug, d); m.set(d._id, d); }
    }
    _ref[cat] = m;
  }
  // 고를 수 있는 목록에서 먼저 찾고, 없으면 참조 전용 색인에서 찾는다. (다른 항목이 가리키는 대상을 풀 때만 쓴다)
  function ref(cat, key) {
    const m = isNode ? loadCategorySync(cat) : _index[cat];
    if (m && m.has(key)) return m.get(key);
    const r = _ref[cat]; return (r && r.get(key)) || null;
  }

  // 닫힌 책의 항목. 고르는 목록에는 안 나오지만, 책이 열려 있을 때 이미 고른 캐릭터는 닫힌 뒤에도 그대로 써야 한다.
  //   key = slug | _id | 영어 이름 | 「한글 (English)」 | 하나뿐인 한글 이름
  // 책이 다시 나오며 영어 이름이 바뀐 항목: 옛 영어 이름(또는 「한글 (옛 영어)」)으로 저장돼 있으면 slug 로 바꿔 준다.
  const _oldEn = {};
  function alias(cat, key) {
    if (typeof key !== 'string' || !key) return key;
    let m = _oldEn[cat]; const n = all(cat).length;
    if (!m || m.n !== n) { m = _oldEn[cat] = { n, by: new Map() }; for (const d of whole(cat)) for (const o of d.old_en || []) m.by.set(o.toLowerCase(), _slugOf(d)); }
    if (!m.by.size) return key;
    const lc = key.toLowerCase(); if (m.by.has(lc)) return m.by.get(lc);
    if (lc.charAt(lc.length - 1) === ')') for (const [o, s] of m.by) if (lc.endsWith(' (' + o + ')')) return s;
    return key;
  }
  const _closedNames = {};
  function closed(cat, key) {
    const m = _ref[cat]; if (!m || !m.size || !key) return null;
    if (m.has(key)) return m.get(key);
    let n = _closedNames[cat];
    if (!n) { n = _closedNames[cat] = new Map(); for (const d of new Set(m.values())) { for (const k of [String(d.name_en || '').toLowerCase(), `${d.name_ko} (${d.name_en})`.toLowerCase(), String(d.name_ko || '')]) if (k) n.set(k, n.has(k) && n.get(k) !== d ? null : d); } }
    return n.get(String(key).toLowerCase()) || n.get(String(key)) || null;
  }
  // 고를 수 있는 것 + 닫힌 것 전부(닫힌 책의 클래스를 쓰는 캐릭터의 하위 클래스 표를 채울 때)
  function whole(cat) { return all(cat).concat([...new Set((_ref[cat] || new Map()).values())]); }
  function isClosed(cat, d) { return FILTER_CATS.has(cat) && !_isAllowedDoc(cat, d); }
  function openedBooks() { return _allowed ? [..._allowed.extra] : []; }

  function _buildIndex(cat, storeDocs, ovr) {
    ovr = ovr || {};
    const m = new Map();
    if (_hasExtra(_allowed)) storeDocs = [2, 1, 0].flatMap(r => storeDocs.filter(d => _rank(d) === r));   // 뒤에 넣은 것이 남으므로 코어를 뒤에
    for (const d of storeDocs) {
      const slug = _slugOf(d);
      // store 문서는 materialize 시 name_ko/name_en/_desc_ko/_desc_en가 이미 baked됨(base⊕overlay⊕file-override 해소).
      if (d.name_en == null) d.name_en = d.name;
      if (d.name_ko == null) d.name_ko = d.name;
      if (_worldOn && _NAMED.has(cat)) d.name_ko = worldName(d.name_ko);
      // L4 클라우드 override(DataManager 라이브 편집)만 store 위에 적용. base/overlay/file-override는 store에 흡수됨.
      _applyOverride(d, ovr[slug]);
      m.set(slug, d);
      m.set(d._id, d);
    }
    _index[cat] = m;
    return m;
  }

  // OVERRIDE 부분필드 적용. name_ko/desc_ko는 조인 필드에 매핑, 그 외는 관리툴이 쓴 필드명 그대로 부착(구조 편집 대비).
  function _applyOverride(joined, ov) {
    if (!ov || typeof ov !== 'object') return;
    for (const f in ov) {
      const v = ov[f];
      if (v == null || v === '') continue;      // 빈값=미설정(BASE/OVERLAY 유지)
      if (f === 'name_ko') joined.name_ko = v;
      else if (f === 'desc_ko') {               // 설명 오버라이드 → 조인 desc 필드
        if (joined._desc_en == null) joined._desc_en = joined.system && joined.system.description && joined.system.description.value;
        joined._desc_ko = v;
      } else joined[f] = v;                      // 기타 필드(향후 구조 override)
    }
  }

  // 단건 조회: key=slug|_id|영문명. cat 미지정 시 전 카테고리 탐색은 비권장(명시 권장).
  function get(cat, key) {
    const m = isNode ? loadCategorySync(cat) : _index[cat];
    if (!m) return null;
    if (m.has(key)) return m.get(key);
    // 영문명 폴백
    for (const v of m.values()) if (v.name_en === key || v.name === key) return v;
    return null;
  }
  function all(cat) {
    if (isNode) loadCategorySync(cat);
    return _baseCache[cat] || [];
  }

  // 표시용 한글명/설명 헬퍼
  function nameKo(doc) { return doc && (doc.name_ko || doc.name); }
  function descKo(doc) { return doc && (doc._desc_ko || (doc.system && doc.system.description && doc.system.description.value)); }

  // FVTT 인라인 @참조(@UUID/@Damage/@Check/@Template/@Localize…) → 한글 가독 렌더.
  // 시트의 모든 FVTT desc 표시 공통 진입점(장비/재주/주문). 미인식 @X[..]는 라벨만 남김.
  const _DMG_KO = { piercing: '관통', slashing: '참격', bludgeoning: '타격', fire: '화염', cold: '냉기', acid: '산성', electricity: '전기', sonic: '음파', mental: '정신', poison: '독', void: '공허', spirit: '영혼', vitality: '활력', force: '역장', bleed: '출혈', untyped: '', precision: '정밀', healing: '회복' };
  const _SAVE_KO = { fortitude: '인내', reflex: '반사', will: '의지' };
  const _SKILL_KO = { acrobatics: '곡예', arcana: '주문학', athletics: '운동', crafting: '제작', deception: '기만', diplomacy: '외교', intimidation: '위협', medicine: '의학', nature: '자연학', occultism: '오컬티즘', performance: '공연', religion: '종교학', society: '사회', stealth: '은신', survival: '생존', thievery: '도둑질' };
  const _CHECK_KO = Object.assign({ perception: '지각', flat: '플랫', spell: '주문' }, _SAVE_KO, _SKILL_KO);
  // 왕국·부대전 판정과 지식 기술 이름
  Object.assign(_CHECK_KO, { agriculture: '농업', arts: '예술', boating: '보트', defense: '방어', engineering: '공학', exploration: '탐험', folklore: '민속', industry: '산업', intrigue: '음모', magic: '마법', politics: '정치', scholarship: '학문', statecraft: '국가 경영', trade: '무역', warfare: '전쟁', wilderness: '야생', morale: '사기', maneuver: '기동', scouting: '정찰' });
  const _LORE_KO = { engineering: '공학', warfare: '전쟁', sailing: '항해', astronomy: '천문학', esoteric: '에소테리카', 'pathfinder-society': '패스파인더 협회', demon: '데몬', scouting: '정찰', cooking: '요리', ocean: '바다', architecture: '건축', jungle: '정글', river: '강', astrology: '점성술', weather: '날씨', mountain: '산', explosives: '폭발물', explosive: '폭발물', mzali: '므잘리', andoran: '안도란', guild: '길드', mathematics: '수학', farming: '농사', underworld: '암흑가', driving: '운전', fireworks: '불꽃놀이', dwarven: '드워프', legal: '법률', games: '놀이', thassilon: '타실론', herbalism: '약초학', mining: '채광' };
  function _checkTypeKo(t) { if (_CHECK_KO[t]) return _CHECK_KO[t]; if (t === 'lore') return '지식'; const m = /^(.*)-lore$/.exec(t); if (m) return (_LORE_KO[m[1]] || m[1].replace(/-/g, ' ')) + ' 지식'; return t; }
  // 매크로 첫 토막이 판정 이름이면 그 이름(왕국 기술·지식), 아니면 ''
  function _checkHead(body) { const t = (/^\s*([a-z][a-z-]*)/.exec(body) || [])[1] || ''; return _CHECK_KO[t] || t === 'lore' || /-lore$/.test(t) ? t : ''; }
  // @Damage 본문에서 |options·traits·name 꼬리를 뗀다(괄호 밖 첫 | 부터)
  function _dmgBody(b) { let d = 0; for (let i = 0; i < b.length; i++) { const c = b[i]; if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (c === '|' && d === 0) return b.slice(0, i); } return b; }
  // 회복 식 뒤에 '회복'이 이어지면 겹치지 않게 유형을 뗀다
  function _healDup(txt, str, end) { return /^\s*(?:만큼\s*)?(?:더\s*)?회복/.test(str.slice(end)) ? txt.replace(/ 회복$/, '') : txt; }
  // @Check 렌더용: 내성='X 내성', 그 외(단순/지각/기술/지식)='X 판정'. 자연스러운 한글 표기.
  const _SAVE_TYPES = new Set(['fortitude', 'reflex', 'will']);
  function _checkPhrase(t) { const ko = _checkTypeKo(t); if (!t || t === 'spell') return ko; return ko + (_SAVE_TYPES.has(t) ? ' 내성' : ' 판정'); }
  function _escDesc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  const _JOURNAL_RULE = { DOc3Pf8wmVxanTIv: 'spellcasting-benefits', '8gcp880pEWZ9VPnF': 'summon' };
  function enrichDesc(html) {
    if (!html) return '';
    let s = String(html);
    // @Localize[PF2E.key] → 사전 한글로 치환(먼저 처리 → 치환된 내용의 @UUID/@Check 등도 이어서 렌더)
    const _loc = _localize || (isNode ? _ensureLocalizeSync() : null);
    s = s.replace(/@Localize\[([^\]]+)\]/g, (m, key) => { const t = _loc && _loc[key]; return t != null ? String(t) : ''; });
    // FVTT 전용 '효과 부여'·저널 링크 문단 제거: <p>@UUID[…-effects…]{효과: X}</p>, <p>@UUID[…journals…]{…}</p>
    // — FVTT에선 클릭/드래그 기능, 패스포지엔 없어 죽은 텍스트 → 문단째(선행 <hr> 포함) 삭제. 문장 중간 참조는 하단 @UUID 해소로 유지.
    s = s.replace(/(<hr\s*\/?>\s*)?<p>(?:\s*@UUID\[Compendium\.pf2e\.(?:[a-z-]*-effects\.Item|journals\.JournalEntry)[^\]]*\](?:\{[^}]*\})?\s*[,;·]?)+\s*<\/p>\s*/g, '');
    // 문단전용 @Embed 제거(FVTT는 전체 카드 임베드, 패스포지엔 이름만 남는 죽은 줄)
    s = s.replace(/(<hr\s*\/?>\s*)?<p>\s*@Embed\[[^\]]+\](?:\{[^}]*\})?\s*<\/p>\s*/g, '');
    // 인라인 행동 매크로 [[/act slug …]]{라벨} → 행동 카탈로그 한글명(FVTT 클릭 굴림 기능 없음 → 텍스트 렌더)
    s = s.replace(/\[\[\/act\s+([a-z0-9-]+)([^\]]*)\]\](?:\{([^}]*)\})?/g, (m, slug, opts, label) => {
      let name = label || '';
      if (!name) { try { const a = get('actions', slug); if (a) name = a.name_ko || a.name; } catch (e) {} }
      if (!name) name = slug.replace(/-/g, ' ');
      const dc = (opts.match(/dc[=:](\d+)/) || [])[1];
      const st = (opts.match(/statistic[=:]([a-z-]+)/) || [])[1];
      const extra = [st ? _checkTypeKo(st) : '', dc ? `DC ${dc}` : ''].filter(Boolean).join(' ');
      return `<span class="ref-link">${_escDesc(name)}${extra ? ` (${extra})` : ''}</span>`;
    });
    // 인라인 굴림 매크로 [[/r 2d6[fire]]]{라벨} / [[/gmr …]] / [[/br …]] → 라벨, 없으면 주사위식+피해유형 한글
    s = s.replace(/\[\[\/[a-z]+\s+((?:[^\[\]]|\[[^\]]*\])*)\]\](?:\{([^}]*)\})?/g, (m, body, label, off, str) => {
      if (label) return `<span class="ref-roll">${_escDesc(label)}</span>`;
      let f = body.replace(/#.*$/, '').replace(/\{([^}]*)\}/g, '$1');
      f = f.replace(/\[([a-z, -]+)\]/g, (mm, tys) => ' ' + tys.split(',').map(t => _DMG_KO[t.trim()] !== undefined ? _DMG_KO[t.trim()] : t.trim()).filter(Boolean).join(' '));
      return `<span class="ref-roll">${_escDesc(_healDup(f.replace(/ 회복 활력$| 활력 회복$/, ' 회복').replace(/\s+/g, ' ').trim(), str, off + m.length))}</span>`;
    });
    // 잔여 [[…]]{라벨} 폴백
    s = s.replace(/\[\[((?:[^\[\]]|\[[^\]]*\])*)\]\](?:\{([^}]*)\})?/g, (m, body, label) => `<span class="ref-roll">${_escDesc(label || body.replace(/^\s*\/[a-z]+\s*/i, '').replace(/#.*$/, '').trim())}</span>`);
    s = s.replace(/@Damage\[((?:[^\[\]]|\[[^\]]*\])*)\](\{[^}]*\})?/g, (m, body, lb, off, str) => {
      body = _dmgBody(body);
      if (/@/.test(body)) { // 수식형: 라벨이 있으면 라벨이 정본 표기, 없으면 수식을 한글로 푼다
        if (lb && lb.length > 2) return `<span class="ref-dmg">${_escDesc(lb.slice(1, -1))}</span>`;
        const fparts = _splitTop(body).map(p => {
          const mm = p.match(/^(.*?)(?:\[([^\]]+)\])?$/); const types = (mm[2] || '').split(',').map(t => t.trim()).filter(Boolean);
          const persistent = types.includes('persistent'); const dts = types.filter(t => !/^@/.test(t) && (t !== 'persistent' && t !== 'healing' || types.length === 1)).map(t => _DMG_KO[t] !== undefined ? _DMG_KO[t] : t).filter(Boolean);
          return `${humanizeFormula(mm[1].trim())} ${persistent ? '지속 ' : ''}${dts.join(' ')}`.replace(/\s+/g, ' ').trim();
        });
        return `<span class="ref-dmg">${_escDesc(fparts.join(' + '))}</span>`;
      }
      const parts = body.split(/,(?![^\[]*\])/).map(p => {
        const mm = p.match(/\(?\s*([0-9dD()+\-* ]+?)\s*\)?\s*\[([^\]]+)\]/);
        if (!mm) return p.replace(/[\[\]]/g, ' ').trim();
        let types = mm[2].split(',').map(t => t.trim()); if (types.includes('healing')) types = types.filter(t => t !== 'vitality'); const persistent = types.includes('persistent');
        const dts = types.filter(t => t !== 'persistent').map(t => _DMG_KO[t] !== undefined ? _DMG_KO[t] : t).filter(Boolean);
        return `${mm[1].trim()} ${persistent ? '지속 ' : ''}${dts.join(' ')}`.replace(/\s+/g, ' ').trim();
      });
      return `<span class="ref-dmg">${_healDup(parts.join(' + '), str, off + m.length)}</span>`;
    });
    s = s.replace(/@Check\[([^\]]+)\](\{[^}]*\})?/g, (m, body) => { const tm = body.match(/(?:^|[|[])type:([a-z0-9-]+)/) || body.match(/\b(perception|flat|fortitude|reflex|will|athletics|acrobatics|arcana|crafting|deception|diplomacy|intimidation|medicine|nature|occultism|performance|religion|society|stealth|survival|thievery)\b/); const type = _checkHead(body) || (tm ? tm[1] : ''); const dc = (body.match(/dc:(\d+)/) || [])[1]; const basic = /basic/.test(body) ? '기본 ' : ''; const rl = basic ? 'basic-save' : type === 'flat' ? 'flat-check' : ''; return rl && rule(rl) ? `<span class="ref-check ref-link rule-link" data-rule="${rl}">${dc ? `DC ${dc} ` : ''}${basic}${_checkPhrase(type)}</span>` : `<span class="ref-check">${dc ? `DC ${dc} ` : ''}${basic}${_checkPhrase(type)}</span>`; });
    // 링크가 정본 이름으로 바뀌므로 뒤 조사를 그 이름의 받침에 맞춘다(라벨 기준으로 적힌 조사 → 의도 파악을 같은 어긋남 방지)
    const JP = '((?:이라면|라면|이라는|라는|이라고|라고|으로|로|이나|나|이며|며|이|가|을|를|은|는|과|와)(?![가-힣]))?';
    const josa = (name, p) => {
      if (!p) return '';
      const ch = String(name).replace(/<[^>]*>/g, '').trim().slice(-1); let jong = null;
      const c = ch.charCodeAt(0);
      if (c >= 0xAC00 && c <= 0xD7A3) jong = (c - 0xAC00) % 28;
      else if (/[0-9]/.test(ch)) jong = [21, 8, 0, 16, 0, 0, 1, 8, 8, 0][+ch];   // 영 일 이 삼 사 오 육 칠 팔 구
      if (jong == null) return p;
      const has = jong !== 0, rieul = jong === 8;
      const pair = { 이: ['이', '가'], 가: ['이', '가'], 을: ['을', '를'], 를: ['을', '를'], 은: ['은', '는'], 는: ['은', '는'], 과: ['과', '와'], 와: ['과', '와'], 이나: ['이나', '나'], 나: ['이나', '나'], 이며: ['이며', '며'], 며: ['이며', '며'], 이라면: ['이라면', '라면'], 라면: ['이라면', '라면'], 이라는: ['이라는', '라는'], 라는: ['이라는', '라는'], 이라고: ['이라고', '라고'], 라고: ['이라고', '라고'] }[p];
      if (pair) return has ? pair[0] : pair[1];
      if (p === '으로' || p === '로') return (has && !rieul) ? '으로' : '로';
      return p;
    };
    // @link[cat.slug]{label}: 프로젝트 네이티브 엔티티 링크 → 항상 정본 name_ko로 렌더(라벨은 참조마다 제각각이라 불일치 원인).
    // 라벨의 뒤 숫자(조건 값 등, 예 "기절 2")만 정본명에 보존. 미해소 엔티티일 때만 라벨/슬러그 폴백.
    s = s.replace(new RegExp('@link\\[([a-z]+)\\.([a-z0-9._-]+)\\](?:\\{([^}]*)\\})?' + JP, 'g'), (m, cat, slug, label, jp) => {
      let name = ''; try { const t = ref(cat, slug); if (t) name = t.name_ko || t.name; } catch (e) {}   // 필터 밖 항목도 이름은 한글로(ref)
      if (name) {
        const numM = label && label.match(/([0-9]+)\s*$/);
        if (numM && !/[0-9]\s*$/.test(name)) name += ' ' + numM[1];
      } else name = label || slug.replace(/-/g, ' ');
      return `<span class="ref-link" data-ref="${cat}.${slug}">${_escDesc(name)}</span>` + josa(name, jp);
    });
    // 저널(규칙 문서) 링크 → 규칙 사전 / 아키타입이면 그 헌신 재주 / 혈통 문서면 그 혈통
    s = s.replace(/@UUID\[Compendium\.pf2e\.journals\.JournalEntry\.(\w+)(?:\.JournalEntryPage\.(\w+))?[^\]]*\](?:\{([^}]*)\})?/g, (m, jid, pid, label) => {
      const rs = _JOURNAL_RULE[pid || ''];
      if (rs && rule(rs)) return `<span class="ref-link rule-link" data-rule="${rs}">${_escDesc(label || rule(rs).name_ko)}</span>`;
      try {
        if (jid === 'vx5FGEG34AxI2dow' && label) { const f = get('feats', label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-dedication'); if (f) return `<span class="ref-link" data-ref="feats.${f.system && f.system.slug || ''}">${_escDesc(label)}</span>`; }
      } catch (e) {}
      return label ? `<span class="ref-link">${_escDesc(label)}</span>` : '';
    });
    // @UUID: 참조 엔티티 정본 한글명으로 해소(로드된 카테고리 한정, 미해소 시 라벨 폴백)
    s = s.replace(new RegExp('@UUID\\[([^\\]]+)\\](?:\\{([^}]*)\\})?' + JP, 'g'), (m, uuid, label, jp) => { let name = ''; try { const t = getByUuid((uuid || '').trim().split(/\s+/)[0]); if (t) name = t.name_ko || t.name; } catch (e) {} const shown = name || label; return shown ? `<span class="ref-link">${_escDesc(shown)}</span>` + (name ? josa(name, jp) : (jp || '')) : (jp || ''); });
    // @Embed: 인라인 임베드 → 참조 엔티티 정본명(전체 임베드 대신 명칭 링크)
    s = s.replace(/@Embed\[([^\]]+)\](?:\{([^}]*)\})?/g, (m, body, label) => { let name = ''; try { const t = getByUuid((body || '').trim().split(/\s+/)[0]); if (t) name = t.name_ko || t.name; } catch (e) {} const shown = label || name; return shown ? `<span class="ref-link">${_escDesc(shown)}</span>` : ''; });
    s = s.replace(/@Template\[([^\]]+)\](\{[^}]*\})?/g, (m, body) => { const d = (body.match(/distance:(\d+)/) || [])[1]; const SH = { emanation: '발산', burst: '폭발', cone: '원뿔', line: '직선' }; const ty = (body.match(/type:(\w+)/) || body.match(/^\s*(emanation|burst|cone|line)\b/) || [])[1]; return `<span class="ref-area">${d || ''}피트 ${SH[ty] || ty || ''}</span>`; });
    s = s.replace(/@[A-Za-z]+\[[^\]]*\](?:\{([^}]*)\})?/g, (m, l) => l || '');
    s = humanizeFormulasInText(s);
    s = linkRuleTerms(s);
    return worldText(s);
  }
  // 설명문 속 규칙 용어에 사전 링크를 단다: 항목마다 처음 한 번만, 태그·기존 링크·머리말(<strong>, <h*>) 안은 건드리지 않는다
  function linkRuleTerms(html) {
    if (!_rulesRe && isNode) _ensureRulesSync();
    if (!_rulesRe || !html) return html;
    const done = new Set([...String(html).matchAll(/data-rule="([a-z0-9-]+)"/g)].map(m => m[1])); let skip = 0; const stack = [];
    return String(html).split(/(<[^>]+>)/).map(part => {
      if (part[0] === '<') {
        const m = /^<(\/)?([a-zA-Z0-9]+)/.exec(part); if (!m) return part;
        const tag = m[2].toLowerCase(), close = !!m[1];
        const skipper = tag === 'strong' || tag === 'b' || /^h\d$/.test(tag) || tag === 'a' || (tag === 'span' && /class="[^"]*\b(ref-|rule-)/.test(part));
        if (!close && !/\/>$/.test(part) && (tag === 'span' || tag === 'strong' || tag === 'b' || tag === 'a' || /^h\d$/.test(tag))) { stack.push(skipper); if (skipper) skip++; }
        else if (close && (tag === 'span' || tag === 'strong' || tag === 'b' || tag === 'a' || /^h\d$/.test(tag))) { const w = stack.pop(); if (w) skip--; }
        return part;
      }
      if (skip > 0 || !part) return part;
      _rulesRe.re.lastIndex = 0;
      return part.replace(_rulesRe.re, (t) => { const slug = _rulesRe.map.get(t); if (!slug || done.has(slug)) return t; done.add(slug); return `<span class="ref-link rule-link" data-rule="${slug}">${t}</span>`; });
    }).join('');
  }
  // 최상위 쉼표로만 나눈다(괄호·대괄호 안의 쉼표는 그대로)
  function _splitTop(str) { const out = []; let d = 0, cur = ''; for (const c of str) { if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if (c === ',' && d === 0) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; }

  // 비-엔티티 매크로(@Check/@Damage/@Template/[[…]] 굴림)를 "지금 시트에 보이는 한글 평문"으로 굽는다(span 없이).
  // 데이터 정리용(bake) — enrichDesc의 해당 변환과 동일 결과의 평문. @UUID/@Embed(엔티티 참조)는 건드리지 않음(→ @link 단계에서 처리).
  function bakePlainMacros(html) {
    if (!html) return html;
    let s = String(html);
    // [[/act slug …]]{label} → 행동 한글명 (+ 판정 DC)
    s = s.replace(/\[\[\/act\s+([a-z0-9-]+)([^\]]*)\]\](?:\{([^}]*)\})?/g, (m, slug, opts, label) => {
      let name = label || '';
      if (!name) { try { const a = get('actions', slug); if (a) name = a.name_ko || a.name; } catch (e) {} }
      if (!name) name = slug.replace(/-/g, ' ');
      const dc = (opts.match(/dc[=:](\d+)/) || [])[1];
      const st = (opts.match(/statistic[=:]([a-z-]+)/) || [])[1];
      const extra = [st ? _checkTypeKo(st) : '', dc ? `DC ${dc}` : ''].filter(Boolean).join(' ');
      return `${name}${extra ? ` (${extra})` : ''}`;
    });
    // [[/r|gmr|br|roll …]]{label} → label 또는 주사위식+피해유형 한글
    s = s.replace(/\[\[\/[a-z]+\s+((?:[^\[\]]|\[[^\]]*\])*)\]\](?:\{([^}]*)\})?/g, (m, body, label, off, str) => {
      if (label) return label;
      let f = body.replace(/#.*$/, '').replace(/\{([^}]*)\}/g, '$1');
      f = f.replace(/\[([a-z, -]+)\]/g, (mm, tys) => ' ' + tys.split(',').map(t => _DMG_KO[t.trim()] !== undefined ? _DMG_KO[t.trim()] : t.trim()).filter(Boolean).join(' '));
      return _healDup(f.replace(/ 회복 활력$| 활력 회복$/, ' 회복').replace(/\s+/g, ' ').trim(), str, off + m.length);
    });
    // 잔여 [[…]]{label}
    s = s.replace(/\[\[((?:[^\[\]]|\[[^\]]*\])*)\]\](?:\{([^}]*)\})?/g, (m, body, label) => label || body.replace(/^\s*\/[a-z]+\s*/i, '').replace(/#.*$/, '').trim());
    // @Damage → 라벨 있으면 라벨(수식형은 라벨이 정본 표기), 없으면 주사위식 + 한글 피해유형
    s = s.replace(/@Damage\[((?:[^\[\]]|\[[^\]]*\])*)\](?:\{([^}]*)\})?/g, (m, body, label, off, str) => {
      if (label) return label;
      body = _dmgBody(body);
      const _dtKo = t => { t = t.trim(); if (t === 'persistent' || /^@/.test(t)) return ''; return _DMG_KO[t] !== undefined ? _DMG_KO[t] : t; };
      // 수식(@actor/ceil/ternary…)이 섞이면 주사위 정적표기 불가 → comma-split 없이 모든 [유형]의 한글만(주사위 생략)
      if (/@|ceil|floor|ternary|round|\bmax\(|\bmin\(|abs\(/.test(body)) {
        const types = []; body.replace(/\[([^\]]+)\]/g, (mm, t) => { t.split(',').forEach(x => { const k = _dtKo(x); if (k) types.push(k); }); return mm; });
        const lit = /^\(?(\d+d\d+)\)?\[/.exec(body);
        return ((lit ? lit[1] + ' ' : '') + [...new Set(types)].join(' ')).trim();
      }
      const parts = body.split(/,(?![^\[]*\])/).map(p => {
        const typeM = p.match(/\[([^\]]+)\]\s*$/) || p.match(/\[([^\]]+)\]/);
        if (!typeM) return p.replace(/[\[\]]/g, ' ').trim();
        let types = typeM[1].split(',').map(t => t.trim()); if (types.includes('healing')) types = types.filter(t => t !== 'vitality'); const persistent = types.includes('persistent');
        const dts = types.map(_dtKo).filter(Boolean);
        const dm = p.match(/\(?\s*([0-9dD()+\-* ]+?)\s*\)?\s*\[/);
        const dice = dm ? dm[1].trim() : '';
        return `${dice} ${persistent ? '지속 ' : ''}${dts.join(' ')}`.replace(/\s+/g, ' ').trim();
      });
      return _healDup(parts.filter(Boolean).join(' + '), str, off + m.length);
    });
    // @Check → 라벨 있으면 라벨, 없으면 (DC) (기본) 한글 판정명
    s = s.replace(/@Check\[([^\]]+)\](?:\{([^}]*)\})?/g, (m, body, label, off, str) => { if (label) { const d = (body.match(/dc:(\d+)/) || [])[1]; return d && !/\d/.test(label) && !/DC ?\d* ?$/.test(str.slice(Math.max(0, off - 8), off)) ? `DC ${d} ${label}` : label; } const tm = body.match(/(?:^|[|[])type:([a-z0-9-]+)/) || body.match(/\b(perception|flat|fortitude|reflex|will|athletics|acrobatics|arcana|crafting|deception|diplomacy|intimidation|medicine|nature|occultism|performance|religion|society|stealth|survival|thievery)\b/); const type = _checkHead(body) || (tm ? tm[1] : ''); const dc = (body.match(/dc:(\d+)/) || [])[1]; const basic = /basic/.test(body) ? '기본 ' : ''; return `${dc ? `DC ${dc} ` : ''}${basic}${_checkPhrase(type)}`.trim(); });
    // @Template → N피트 형태
    s = s.replace(/@Template\[([^\]]+)\](\{[^}]*\})?/g, (m, body) => { const d = (body.match(/distance:(\d+)/) || [])[1]; const SH = { emanation: '발산', burst: '폭발', cone: '원뿔', line: '직선' }; const ty = (body.match(/type:(\w+)/) || body.match(/^\s*(emanation|burst|cone|line)\b/) || [])[1]; return `${d || ''}피트 ${SH[ty] || ty || ''}`.trim(); });
    s = s.replace(/(내성|판정)((?:<\/[a-z]+>)?) \1(?![가-힣]*자)/g, '$1$2');
    return s;
  }

  // @UUID/@Embed(엔티티 참조) → @link[cat.slug] 변환. 콘텐츠 카테고리만(effects/journals/외부 몬스터 등 제외 → @UUID 유지).
  const _LINK_CATS = new Set(['feats', 'spells', 'equipment', 'actions', 'conditions', 'heritages', 'ancestries', 'backgrounds', 'deities', 'classes']);
  function _uuidToCatSlug(uuid) {
    const u = (uuid || '').trim().split(/\s+/)[0];
    const parts = u.split('.'); const id = parts[parts.length - 1]; const pack = parts[2];
    let cat = PACK2CAT[pack], t = null;
    if (cat) { const m = isNode ? loadCategorySync(cat) : _index[cat]; if (m && m.has(id)) t = m.get(id); else cat = null; }
    if (!t) { for (const c of CATEGORIES) { const m = isNode ? loadCategorySync(c) : _index[c]; if (m && m.has(id)) { t = m.get(id); cat = c; break; } } }
    if (!t || !cat || !_LINK_CATS.has(cat)) return null;
    const slug = (t.system && t.system.slug) || '';
    return slug ? { cat, slug } : null;
  }
  function bakeEntityLinks(html) {
    if (!html) return html;
    let s = String(html);
    const conv = (m, uuid, label) => { const cs = _uuidToCatSlug(uuid); if (!cs) return m; return `@link[${cs.cat}.${cs.slug}]${label != null ? `{${label}}` : ''}`; };
    s = s.replace(/@UUID\[([^\]]+)\](?:\{([^}]*)\})?/g, conv);
    s = s.replace(/@Embed\[([^\]]+)\](?:\{([^}]*)\})?/g, conv);
    return s;
  }

  /* ====== Predicate 엔진 (pf2e 포맷) ======
   * predicate: 배열. 원소 = 문자열(옵션 존재) | {not} | {and} | {or} | {nor} | {nand}
   *           | {lt|gt|lte|gte|eq:[a,b]} | {xor} | {iff}
   * options: Set<string> 또는 배열.
   */
  function _opt(options) { return options instanceof Set ? options : new Set(options || []); }

  function testPredicate(predicate, options) {
    if (!predicate || (Array.isArray(predicate) && predicate.length === 0)) return true;
    const opts = _opt(options);
    const arr = Array.isArray(predicate) ? predicate : [predicate];
    return arr.every(s => _testStatement(s, opts));
  }

  function _testStatement(st, opts) {
    if (typeof st === 'string') return opts.has(st);
    if (!st || typeof st !== 'object') return false;
    if ('not' in st) return !_testStatement(st.not, opts);
    if ('and' in st) return st.and.every(s => _testStatement(s, opts));
    if ('or' in st) return st.or.some(s => _testStatement(s, opts));
    if ('nor' in st) return !st.nor.some(s => _testStatement(s, opts));
    if ('nand' in st) return !st.nand.every(s => _testStatement(s, opts));
    if ('xor' in st) return st.xor.filter(s => _testStatement(s, opts)).length === 1;
    if ('iff' in st) { const r = st.iff.map(s => _testStatement(s, opts)); return r.every(Boolean) || r.every(x => !x); }
    // 수치 비교: {gte:["a","b"]} — a,b는 옵션 prefix:value 또는 숫자
    for (const op of ['gt', 'gte', 'lt', 'lte', 'eq']) {
      if (op in st) { const [a, b] = st[op]; return _cmp(op, _numFromOpt(a, opts), _numFromOpt(b, opts)); }
    }
    return false;
  }
  function _numFromOpt(x, opts) {
    if (typeof x === 'number') return x;
    if (typeof x === 'string') {
      const n = Number(x); if (!Number.isNaN(n)) return n;
      // 옵션 중 "x:<num>" 형태 탐색
      const pre = x + ':';
      for (const o of opts) if (o.startsWith(pre)) { const v = Number(o.slice(pre.length)); if (!Number.isNaN(v)) return v; }
    }
    return 0;
  }
  function _cmp(op, a, b) {
    switch (op) { case 'gt': return a > b; case 'gte': return a >= b; case 'lt': return a < b; case 'lte': return a <= b; case 'eq': return a === b; }
    return false;
  }

  // ---- UUID 조회 (GrantItem용): "Compendium.pf2e.<pack>.Item.<id>" ----
  // pack → category 매핑(주요). 모르면 전 카테고리 _id 탐색.
  const PACK2CAT = {
    'feats-srd': 'feats', classfeatures: 'feats', ancestryfeatures: 'feats', 'campaign-feats': 'feats',
    'equipment-srd': 'equipment', 'spells-srd': 'spells', spells: 'spells',
    'spell-effects': 'effects', 'feat-effects': 'effects', 'equipment-effects': 'effects',
    'other-effects': 'effects', 'bestiary-effects': 'effects', 'campaign-effects': 'effects', conditionitems: 'conditions',
    actionspf2e: 'actions', heritages: 'heritages', ancestries: 'ancestries', backgrounds: 'backgrounds',
    deities: 'deities', classes: 'classes',
  };
  function getByUuid(uuid) {
    if (!uuid || typeof uuid !== 'string') return null;
    const parts = uuid.split('.');
    const id = parts[parts.length - 1];
    const pack = parts[2];
    const cat = PACK2CAT[pack];
    if (cat) { const m = isNode ? loadCategorySync(cat) : _index[cat]; if (m && m.has(id)) return m.get(id); }
    for (const c of CATEGORIES) { const m = isNode ? loadCategorySync(c) : _index[c]; if (m && m.has(id)) return m.get(id); }
    if (cat && _ref[cat] && _ref[cat].has(id)) return _ref[cat].get(id);   // 정본 필터 밖이지만 가리켜진 항목
    for (const c of CATEGORIES) { if (_ref[c] && _ref[c].has(id)) return _ref[c].get(id); }
    return null;
  }

  // ---- 브래킷 해소: "{item|path}" / "{actor|path}" ----
  // ctx = { item: doc, rulesSelections: {flag:value}, actor }
  function resolveBrackets(val, ctx) {
    if (typeof val !== 'string') return val;
    if (val.indexOf('{') === -1) return val;
    return val.replace(/\{(item|actor)\|([^}]+)\}/g, (m, who, path) => {
      try {
        if (who === 'item') {
          if (path.startsWith('flags.system.rulesSelections.')) {
            const flag = path.slice('flags.system.rulesSelections.'.length);
            return (ctx.rulesSelections && ctx.rulesSelections[flag] != null) ? ctx.rulesSelections[flag] : m;
          }
          if (path === 'id') return (ctx.item && ctx.item._id) || m;
          if (path === 'name') return (ctx.item && (ctx.item.name_ko || ctx.item.name)) || m;
          return _dig(ctx.item, path) ?? m;
        }
        if (who === 'actor') return _dig(ctx.actor, path) ?? m;
      } catch (e) {}
      return m;
    });
  }
  function _dig(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }

  // ---- FVTT 수식 → 읽을 수 있는 한글 (설명문에 수식이 그대로 보이지 않게) ----
  // "(ceil(@actor.level/2)+2)d4" → "(레벨의 절반(올림)+2)d4", ternary(gte(@actor.level,5),2,1) → "1(5레벨부터 2)"
  const _FVAR = { 'actor.level': '레벨', 'item.rank': '주문 랭크', 'item.level': '주문 랭크', 'item.system.level.value': '아이템 레벨' };
  const _ABIL_KO = { str: '근력', dex: '민첩', con: '건강', int: '지능', wis: '지혜', cha: '매력' };
  function _fvarKo(path) {
    if (_FVAR[path]) return _FVAR[path];
    let m = /^actor\.abilities\.(\w+)\.mod$/.exec(path); if (m) return (_ABIL_KO[m[1]] || m[1]) + ' 수정치';
    m = /^actor\.strikes\.ranged/.exec(path); if (m) return '원거리 타격 수정치';
    m = /^actor\.strikes/.exec(path); if (m) return '타격 수정치';
    return null;
  }
  function humanizeFormula(src) {
    const s = String(src); let i = 0;
    const ws = () => { while (s[i] === ' ') i++; };
    function num() { const m = /^\d+(\.\d+)?/.exec(s.slice(i)); if (!m) return null; i += m[0].length; return { t: 'n', v: +m[0] }; }
    function primary() {
      ws(); let node;
      if (s[i] === '(') { i++; node = expr(); ws(); if (s[i] !== ')') throw 0; i++; node = { t: 'p', a: node }; }
      else if (s[i] === '@') { const m = /^@([A-Za-z][\w.]*)/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; const ko = _fvarKo(m[1]); if (!ko) throw 0; node = { t: 'v', ko }; }
      else if (/[a-z]/.test(s[i] || '')) { const m = /^([a-z]+)\s*\(/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; const args = []; ws(); if (s[i] !== ')') { args.push(expr()); ws(); while (s[i] === ',') { i++; args.push(expr()); ws(); } } if (s[i] !== ')') throw 0; i++; node = { t: 'f', f: m[1], args }; }
      else { node = num(); if (!node) throw 0; }
      ws();
      if (s[i] === 'd' && /\d/.test(s[i + 1] || '')) { i++; const n = num(); node = { t: 'd', a: node, n: n.v }; }
      return node;
    }
    function unary() { ws(); if (s[i] === '-') { i++; return { t: 'neg', a: unary() }; } return primary(); }
    function term() { let a = unary(); ws(); while (s[i] === '*' || s[i] === '/') { const op = s[i++]; a = { t: 'b', op, a, b: unary() }; ws(); } return a; }
    function expr() { let a = term(); ws(); while (s[i] === '+' || s[i] === '-') { const op = s[i++]; a = { t: 'b', op, a, b: term() }; ws(); } return a; }
    const strip = n => (n && n.t === 'p') ? strip(n.a) : n;
    function chain(n) { // ternary(gte(V,k),a,ternary(...)) → {ko, steps:[[k,a]], def}
      const steps = []; let ko = null; n = strip(n);
      while (n.t === 'f' && n.f === 'ternary' && n.args.length === 3) {
        const c = strip(n.args[0]); if (!(c.t === 'f' && c.f === 'gte' && c.args.length === 2)) return null;
        const v = strip(c.args[0]), k = strip(c.args[1]); if (v.t !== 'v' || k.t !== 'n') return null;
        if (ko && ko !== v.ko) return null; ko = v.ko; steps.push([k.v, r(n.args[1])]); n = strip(n.args[2]);
      }
      if (!steps.length) return null;
      return { ko, steps: steps.reverse(), def: r(n) };
    }
    function r(n) {
      switch (n.t) {
        case 'n': return String(n.v);
        case 'v': return n.ko;
        case 'p': return isSum(n.a) ? '(' + r(strip(n.a)) + ')' : r(n.a);
        case 'neg': return '-' + r(n.a);
        case 'd': { const a = strip(n.a); return (a.t === 'n' ? r(a) : group(r(a))) + 'd' + n.n; }
        case 'b': {
          const b = strip(n.b);
          if (n.op === '/' && b.t === 'n' && b.v === 2) return wrap(n.a) + '의 절반';
          if (n.op === '*' && b.t === 'n') return wrap(n.a) + '×' + b.v;
          if (n.op === '*' || n.op === '/') return wrap(n.a) + (n.op === '*' ? '×' : '÷') + wrap(n.b);
          return r(n.a) + ' ' + n.op + ' ' + r(n.b);
        }
        case 'f': {
          const A = n.args;
          if ((n.f === 'floor' || n.f === 'ceil' || n.f === 'round') && A.length === 1) { const q = n.f === 'floor' ? '내림' : n.f === 'ceil' ? '올림' : '반올림'; return addq(strip(A[0]), q); }
          if ((n.f === 'max' || n.f === 'min') && A.length === 2) {
            const a = strip(A[0]), b = strip(A[1]);
            const [k, x] = a.t === 'n' ? [a, b] : b.t === 'n' ? [b, a] : [null, null];
            if (k) return addq(x, (n.f === 'max' ? '최소 ' : '최대 ') + k.v);
          }
          if (n.f === 'ternary') { const c = chain(n); if (c) { const unit = c.ko === '레벨' ? '레벨' : c.ko === '주문 랭크' ? '랭크' : ' ' + c.ko; return c.def + '(' + c.steps.map(([k, a]) => `${k}${unit}부터 ${a}`).join(', ') + ')'; } }
          if (n.f === 'resolve' && A.length === 1) return r(A[0]);
          throw 0;
        }
      }
      throw 0;
    }
    function group(x) { let d = 0; if (x[0] !== '(') return '(' + x + ')'; for (let k = 0; k < x.length; k++) { if (x[k] === '(') d++; else if (x[k] === ')') { d--; if (d === 0 && k < x.length - 1) return '(' + x + ')'; } } return x; }
    const isSum = n => { n = strip(n); return n.t === 'b' && (n.op === '+' || n.op === '-'); };
    function wrap(n) { return isSum(n) ? '(' + r(strip(n)) + ')' : r(n); }
    function addq(x, q) { return isSum(x) ? '(' + r(strip(x)) + ', ' + q + ')' : r(x) + '(' + q + ')'; }
    try { let ast = expr(); ws(); if (i !== s.length) throw 0; if (ast.t === 'p' && strip(ast).t === 'd') ast = strip(ast); return r(ast); }
    catch (e) { return s.replace(/@([A-Za-z][\w.]*)/g, (m, p) => _fvarKo(p) || m); }
  }
  // 글 속에 그대로 남은 수식(@actor.level 등)을 찾아 한글로 바꾼다. 수식 앞뒤 괄호·주사위(d6)까지 한 덩어리로 본다.
  function humanizeFormulasInText(text) {
    if (!/@(actor|item)\./.test(text)) return text;
    let out = '', pos = 0; const re = /@(actor|item)\.[\w.]+/g; let m;
    const okc = c => /[A-Za-z0-9_.@()+\-*/, ]/.test(c);
    while ((m = re.exec(text))) {
      if (m.index < pos) continue;
      let a = m.index, b = m.index + m[0].length;
      while (a > pos && okc(text[a - 1]) && !/[가-힣]/.test(text[a - 1])) a--;
      while (a < m.index && (text[a] === ' ' || text[a] === ',' || /[a-z]/i.test(text[a]) && !/^[a-z]+\(/i.test(text.slice(a)) && text[a] !== '@')) a++;
      // 오른쪽: 괄호 균형을 맞추고 연산이 이어지는 동안 넓힌다
      let depth = 0; for (let k = a; k < b; k++) { if (text[k] === '(') depth++; else if (text[k] === ')') depth--; }
      while (b < text.length) {
        const c = text[b];
        if (c === ')') { if (depth <= 0) break; depth--; b++; continue; }
        if (c === '(') { depth++; b++; continue; }
        if (depth > 0 && okc(c)) { b++; continue; }
        if (/[0-9+\-*/.]/.test(c) || (c === ' ' && /^ ?[+\-*/] ?[\d@(a-z]/.test(text.slice(b)))) { b++; continue; }
        break;
      }
      while (depth < 0 && text[a] === '(') { a++; depth++; }
      while (a < b && text[a] === '(' && depth > 0) { a++; depth--; }
      const dm = /^d\d+/.exec(text.slice(b)); if (dm) b += dm[0].length;
      const seg = text.slice(a, b).trim(); if (!seg) continue;
      const raw = text.slice(a, b), lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
      out += text.slice(pos, a) + lead + humanizeFormula(seg) + trail; pos = b; re.lastIndex = b;
    }
    return out + text.slice(pos);
  }
  // ---- FVTT 수식 평가: "max(1,floor(@actor.level/2))" / "@actor.level" / "floor(@actor.abilities.str.mod/2)" ----
  // ctx.actor = { level, abilities:{str..cha = mod 숫자} }. 미지원 형태(삼항 등)는 NaN(graceful).
  function evalFormula(val, ctx) {
    if (typeof val === 'number') return val;
    if (typeof val !== 'string') return NaN;
    let s = resolveBrackets(val.trim(), ctx || {});
    if (s === '') return NaN;
    const actor = (ctx && ctx.actor) || {};
    s = s.replace(/@actor\.level\b/g, String(actor.level || 0));
    s = s.replace(/@actor\.abilities\.(\w+)\.mod\b/g, (m, ab) => String((actor.abilities && actor.abilities[ab]) || 0));
    s = s.replace(/@[\w.]+/g, '0'); // 미지원 @참조 → 0 (graceful)
    // 식별자 화이트리스트: 허용 함수만 남기고 제거 후 잔여 글자 있으면 거부
    const residue = s.replace(/\b(max|min|floor|ceil|abs|round|sign)\b/g, '').replace(/[0-9+\-*/%(),.\s]/g, '');
    if (residue.length) return NaN; // 알 수 없는 식별자/연산 → 거부
    try {
      const fn = new Function('max', 'min', 'floor', 'ceil', 'abs', 'round', 'sign', 'return (' + s + ');');
      const r = fn(Math.max, Math.min, Math.floor, Math.ceil, Math.abs, Math.round, Math.sign);
      return (typeof r === 'number' && isFinite(r)) ? r : NaN;
    } catch (e) { return NaN; }
  }

  const API = {
    CATEGORIES, loadAllowed, loadCategory, loadCategorySync, get, ref, closed, alias, whole, isClosed, openedBooks, adventureDocs, hasExtra: () => _hasExtra(_allowed), isExtra: _isExtra, world, worldText, worldRows, worldLang, all, nameKo, descKo, enrichDesc, bakePlainMacros, bakeEntityLinks, loadLocalize, oldNameOf,
    loadGlossary, glossary, traitKo, loadRules, rule, linkRuleTerms,
    testPredicate, _testStatement, getByUuid, resolveBrackets, evalFormula, humanizeFormula, humanizeFormulasInText,
    _state: { base: _baseCache, ovl: _ovlCache, ovr: _ovrCache, index: _index },
  };
  root.PF2eData = API;
  if (isNode && typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
