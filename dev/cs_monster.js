// ═══════════════════════════════════════════════════════════════
//  cs_monster.js — MonsterDB ACCESS 레이어
//  BASE(pf2e 영문, 수치·구조) ⊕ OVERLAY(한글 텍스트) 조인 → 앱이 쓰는 형태로 노출.
//  설계: dev/PATHFORGE_REBASE_DESIGN.md (3-레이어 아키텍처의 ACCESS 층)
//  - 수치는 BASE 그대로, 표시는 KO 우선 + EN 병기. 읽기 전용 자료(굴림 없음).
//  - 앱(렌더)은 pf2e 원형 경로를 몰라도 됨 — 접근자가 어댑터.
// ═══════════════════════════════════════════════════════════════
(function (root) {
  'use strict';

  // ─── 데이터 로드 (브라우저: fetch / Node: fs), 다중팩 누적 ──────────
  const _base = [];                       // 누적 [{id,source,name,system,items}]
  const _byId = Object.create(null);      // id → creature
  const _koById = Object.create(null);    // id → 오버레이 (이름충돌 방지: id 고정)
  let _loaded = false;
  const DEFAULT_PACKS = ['monster-core', 'monster-core-2', 'npc-core',
    'bestiary', 'bestiary-2', 'bestiary-3', 'hazards', 'npc-gallery'];

  // 시스템 통합 용어 사전(PF2e-KR lang 기반): skill/sense/condition/ability/save/trait slug→한글.
  // tools/rebase/build_glossary.mjs 로 생성. 미로드 시 slug 폴백(graceful).
  let _gloss = { skill: {}, sense: {}, condition: {}, ability: {}, save: {}, trait: {}, attackEffect: {}, language: {} };
  let _locDesc = {};                      // @Localize 키→한글 공통 능력 설명(derived/localize.ko.json)
  let _spMeta = {};                       // 주문 시전·거리·대상·지속 영문값→한글(_spell_meta.ko.json)
  let _traitDesc = {};                     // PascalKey→한글 특성 설명(_trait_desc.ko.json). 칩 클릭 팝오버용.
  const RARITY_KO = { uncommon: '고급', rare: '희귀', unique: '고유', common: '일반' };
  function _g(cat, slug) { const m = _gloss[cat]; const v = m && m[slug]; return v != null ? v : slug; }
  // 특성 설명 조회: slug→PascalCase 키. 미스 시 값접미사를 한 단계씩 떼며 베이스 특성으로 폴백
  //   (reach-10→Reach, two-hand-d8→TwoHand, range-increment-20→RangeIncrement→Range).
  function _pascalTrait(s) { return String(s || '').split('-').map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(''); }
  function _traitDescOf(slug) {
    let s = String(slug || '');
    while (s) {
      const d = _traitDesc[_pascalTrait(s)];
      if (d) return d;
      const i = s.lastIndexOf('-');
      if (i < 0) break;
      s = s.slice(0, i);
    }
    return '';
  }
  // 특성 칩 HTML(설명 있으면 클릭 가능 .info + data-trait). cls: 추가 클래스(예 'sm').
  function _traitChip(slug, cls) {
    const ko = _esc(_g('trait', slug));
    const klass = 'mon-trait' + (cls ? ' ' + cls : '');
    if (!_traitDescOf(slug)) return `<span class="${klass}">${ko}</span>`;
    return `<span class="${klass} info" data-trait="${_esc(slug)}" title="눌러서 설명 보기">${ko}</span>`;
  }

  // 크리처 토큰 아이콘: { [source]: { [baseId]: "<file>.webp" } }. tools/build_creature_icons.mjs 로 생성.
  // pf2e-tokens-{monster,npc}-core 모듈 토큰을 256px 벤더링(dev/data/creature-icons/). 미로드 시 아이콘 생략.
  let _iconMap = null, _ICON_BASE = 'data/creature-icons/';
  const _ICON_VER = 3;                             // 아이콘 재빌드 시 ++ (이미지 URL 동일·내용변경 캐시버스트)
  function creatureIcon(c) {                        // 토큰 파일명(상대경로) — 없으면 ''
    if (!c || !_iconMap) return '';
    const bucket = _iconMap[c.source];             // c.id 는 교차팩 충돌 시 'id--source'로 변형 → 원본 id 복원
    const bid = String(c.id).split('--')[0];
    let file = bucket && bucket[bid];
    if (!file && c.more) for (const k in _iconMap) if (_iconMap[k] && _iconMap[k][bid]) { file = _iconMap[k][bid]; break; }  // 모험책에 다시 실린 같은 크리처
    return file ? _ICON_BASE + file + '?ic=' + _ICON_VER : '';
  }

  // 임베디드 아이템(타격/능력/주문) FVTT 아이콘: { [item._id]: "systems/pf2e/icons/..." 또는 "icons/..." }.
  // tools/rebase/extract_item_icons.mjs 로 추출 → dev/data/icons/ 아래 벤더링. 미로드 시 타입별 기본 아이콘.
  let _itemImg = null, _ITEM_ICON_BASE = 'data/icons/';
  let _iconLookup = null;                 // 플레이어 시트 icon_map.json(scope→slug/name→path) 재사용(장비/주문 보강)
  const _IIMG_VER = '1.06';
  // FVTT가 "고유 아트 없음"에 쓰는 제네릭(행동비용·기본) img — 깔끔한 타입별 SVG로 대체할 대상
  const _GENERIC_IMG = new Set([
    'systems/pf2e/icons/actions/Passive.webp','systems/pf2e/icons/actions/OneAction.webp',
    'systems/pf2e/icons/actions/TwoActions.webp','systems/pf2e/icons/actions/ThreeActions.webp',
    'systems/pf2e/icons/actions/Reaction.webp','systems/pf2e/icons/actions/FreeAction.webp',
    'systems/pf2e/icons/default-icons/action.svg','systems/pf2e/icons/default-icons/melee.svg',
    'systems/pf2e/icons/default-icons/spellcastingEntry.svg','systems/pf2e/icons/default-icons/lore.svg',
    'icons/svg/mystery-man.svg','systems/pf2e/icons/default-icons/npc.svg'
  ]);
  const _TYPE_DEFAULT = {
    melee: 'systems/pf2e/icons/default-icons/melee.svg',
    action: 'systems/pf2e/icons/default-icons/action.svg',
    spell: 'systems/pf2e/icons/default-icons/spell.svg'
  };
  // FVTT가 고유 아트를 안 주는 자연무기/능력에 의미 기반 테마 아이콘 부여(이름 키워드 매칭, 순서=우선순위)
  const _NAT_ICONS = [
    ['claw','icons/skills/melee/strike-blade-claw-red.webp'],['talon','icons/skills/melee/strike-blade-claw-red.webp'],
    ['jaw','icons/creatures/abilities/fangs-teeth-bite.webp'],['maw','icons/creatures/abilities/mouth-teeth-rows-red.webp'],
    ['fang','icons/creatures/abilities/fang-tooth-blood-red.webp'],['tooth','icons/creatures/abilities/fang-tooth-blood-red.webp'],
    ['teeth','icons/creatures/abilities/fang-tooth-blood-red.webp'],['bite','icons/creatures/abilities/fangs-teeth-bite.webp'],
    ['tail','icons/creatures/abilities/tail-swipe-green.webp'],['sting','icons/creatures/abilities/stinger-poison-green.webp'],
    ['wing','icons/creatures/abilities/wing-batlike-purple-blue.webp'],['beak','icons/creatures/abilities/mouth-teeth-sharp.webp'],
    ['horn','icons/creatures/abilities/bull-head-horns-glowing.webp'],['gore','icons/creatures/abilities/bull-head-horns-glowing.webp'],
    ['tusk','icons/creatures/abilities/bull-head-horns-glowing.webp'],['antler','icons/creatures/abilities/bull-head-horns-glowing.webp'],
    ['pincer','icons/creatures/claws/pincer-crab-brown.webp'],['mandible','icons/creatures/invertebrates/spider-mandibles-brown.webp'],
    ['tongue','icons/creatures/abilities/mouth-teeth-tongue-purple.webp'],
    ['tentacle','icons/creatures/tentacles/tentacles-eyes-poisoned-green.webp'],['tendril','icons/creatures/tentacles/tentacles-eyes-poisoned-green.webp'],
    ['trunk','icons/creatures/tentacles/tentacles-eyes-poisoned-green.webp'],['pseudopod','icons/creatures/tentacles/tentacles-eyes-poisoned-green.webp'],
    ['hoof','icons/creatures/abilities/paw-print-tan.webp'],['paw','icons/creatures/abilities/paw-print-tan.webp'],
    ['trample','icons/creatures/abilities/paw-print-tan.webp'],['foot','icons/creatures/abilities/paw-print-tan.webp'],
    ['leg','icons/creatures/abilities/paw-print-tan.webp'],
    ['fist','icons/skills/melee/unarmed-punch-fist-yellow-red.webp'],['punch','icons/skills/melee/unarmed-punch-fist-yellow-red.webp'],
    ['hand','icons/skills/melee/unarmed-punch-fist-yellow-red.webp'],['slam','icons/skills/melee/unarmed-punch-fist-yellow-red.webp'],
    // 무기류(자연무기 매칭 후순위) — 능력 이름에도 재사용
    ['scimitar','icons/skills/melee/strike-blade-blood-red.webp'],['sword','icons/skills/melee/strike-blade-blood-red.webp'],
    ['blade','icons/skills/melee/strike-blade-blood-red.webp'],['dagger','icons/skills/melee/strike-blade-blood-red.webp'],
    ['rapier','icons/skills/melee/strike-blade-blood-red.webp'],['glaive','icons/skills/melee/strike-blade-blood-red.webp'],
    ['axe','icons/skills/melee/strike-axe-red.webp'],['pick','icons/skills/melee/strike-axe-red.webp'],
    ['spear','icons/skills/melee/spear-tips-three-green.webp'],['lance','icons/skills/melee/spear-tips-three-green.webp'],
    ['pike','icons/skills/melee/spear-tips-three-green.webp'],['trident','icons/skills/melee/spear-tips-three-green.webp'],
    ['halberd','icons/skills/melee/spear-tips-three-green.webp'],['javelin','icons/skills/melee/spear-tips-three-green.webp'],
    ['hammer','icons/skills/melee/hand-grip-hammer-spiked-blue.webp'],['maul','icons/skills/melee/hand-grip-hammer-spiked-blue.webp'],
    ['mace','icons/weapons/maces/mace-flanged-steel-grey.webp'],['morningstar','icons/weapons/maces/mace-flanged-steel-grey.webp'],
    ['club','icons/skills/melee/strike-club-red.webp'],['cudgel','icons/skills/melee/strike-club-red.webp'],
    ['staff','icons/skills/melee/strike-club-red.webp'],['flail','icons/weapons/maces/mace-flanged-steel-grey.webp'],
    ['whip','icons/skills/melee/strike-chain-whip-blue.webp'],['chain','icons/skills/melee/strike-chain-whip-blue.webp'],
    ['lash','icons/skills/melee/strike-chain-whip-blue.webp'],
    ['rock','icons/weapons/thrown/throwing-rock.webp'],['stone','icons/weapons/thrown/throwing-rock.webp'],
    ['boulder','icons/weapons/thrown/throwing-rock.webp'],
    ['vine','icons/magic/nature/vines-thorned-entwined-glow-green.webp'],['branch','icons/magic/nature/vines-thorned-entwined-glow-green.webp'],
    ['root','icons/magic/nature/vines-thorned-entwined-glow-green.webp'],['thorn','icons/magic/nature/vines-thorned-entwined-glow-green.webp'],
    ['strike','icons/skills/melee/strike-blade-blood-red.webp']
  ];
  const _ABIL_ICONS = [
    ['breath','icons/creatures/abilities/dragon-breath-purple.webp'],
    ['frightful','icons/creatures/abilities/lion-roar-yellow.webp'],['fear','icons/creatures/abilities/lion-roar-yellow.webp'],
    ['terror','icons/creatures/abilities/lion-roar-yellow.webp'],['roar','icons/creatures/abilities/lion-roar-yellow.webp'],
    ['howl','icons/creatures/abilities/lion-roar-yellow.webp'],
    ['swallow','icons/creatures/abilities/mouth-teeth-rows-red.webp'],['engulf','icons/creatures/abilities/mouth-teeth-rows-red.webp'],
    ['grab','icons/skills/melee/unarmed-punch-fist-yellow-red.webp'],['constrict','icons/creatures/tentacles/tentacles-eyes-poisoned-green.webp'],
    ['regenerat','icons/magic/nature/root-vine-caduceus-healing.webp'],['fast healing','icons/magic/nature/root-vine-caduceus-healing.webp'],
    ['healing','icons/magic/nature/root-vine-caduceus-healing.webp'],
    ['gaze','icons/magic/perception/eye-tendrils-web-purple.webp'],['sight','icons/magic/perception/eye-tendrils-web-purple.webp'],
    ['vision','icons/magic/perception/eye-tendrils-web-purple.webp'],['darkvision','icons/magic/perception/eye-tendrils-web-purple.webp'],
    ['aura','icons/magic/control/silhouette-aura-energy.webp'],['emanation','icons/magic/control/silhouette-aura-energy.webp'],
    ['telepathy','icons/magic/control/silhouette-aura-energy.webp'],['mental','icons/magic/control/silhouette-aura-energy.webp'],
    ['psychic','icons/magic/control/silhouette-aura-energy.webp'],
    ['poison','icons/magic/death/skull-poison-green.webp'],['venom','icons/magic/death/skull-poison-green.webp'],
    ['lifesense','icons/magic/perception/eye-tendrils-web-purple.webp'],['scent','icons/magic/perception/eye-tendrils-web-purple.webp'],
    ['tremorsense','icons/magic/perception/eye-tendrils-web-purple.webp'],['sense','icons/magic/perception/eye-tendrils-web-purple.webp'],
    ['spell','systems/pf2e/icons/default-icons/spell.svg']
  ];
  function _kwIcon(map, name) { for (const [kw, p] of map) if (name.indexOf(kw) >= 0) return p; return null; }
  // 능력 테마 아이콘: 능력 키워드 → 자연무기/무기 키워드(능력 이름에 신체부위·무기 자주 등장)
  function _abilThemeIcon(nameEn) { return _kwIcon(_ABIL_ICONS, nameEn) || _kwIcon(_NAT_ICONS, nameEn); }
  function _imLook(scope, slug, nameEn) { const m = _iconLookup && _iconLookup[scope]; if (!m) return null; return m[slug] || m[nameEn] || null; }

  // 아이템 아이콘 URL: ① FVTT 고유 아트 ② 타입별 보강(장비/주문맵·자연무기/능력 키워드) ③ 타입 기본
  function itemIcon(obj, type) {
    const o = (obj && typeof obj === 'object') ? obj : { id: obj };
    const img = o.id && _itemImg && _itemImg[o.id];
    if (img && !_GENERIC_IMG.has(img)) return _ITEM_ICON_BASE + img + '?v=' + _IIMG_VER;  // 고유 아트
    const nameEn = ((o.name && o.name.en) || '').toLowerCase();
    const slug = o.slug || '';
    let use = null;
    if (type === 'spell') use = _imLook('spell', slug, nameEn);
    else if (type === 'melee') use = _imLook('equipment', slug, nameEn) || _kwIcon(_NAT_ICONS, nameEn);
    else if (type === 'action') use = _abilThemeIcon(nameEn);
    return _ITEM_ICON_BASE + (use || _TYPE_DEFAULT[type] || _TYPE_DEFAULT.action) + '?v=' + _IIMG_VER;
  }

  async function load(opts) {
    opts = opts || {};
    const dir = opts.dir || 'data/creatures/';
    const packs = opts.packs || DEFAULT_PACKS;
    const useFetch = typeof window !== 'undefined' && typeof fetch === 'function';
    for (const p of packs) {
      let base, ko;
      try {
        if (useFetch) {
          base = await fetch(`${dir}${p}.base.json`).then(r => r.ok ? r.json() : null);
          if (!base) { console.warn(`[MonsterDB] BASE 없음 스킵: ${p}`); continue; }
          ko = await fetch(`${dir}${p}.ko.json`).then(r => r.ok ? r.json() : null).catch(() => null) || {};
        } else {
          const fs = require('fs');
          base = JSON.parse(fs.readFileSync(`${dir}${p}.base.json`, 'utf8'));
          try { ko = JSON.parse(fs.readFileSync(`${dir}${p}.ko.json`, 'utf8')); } catch (e) { ko = {}; }
        }
        _ingest(base, ko);
      } catch (e) { console.warn(`[MonsterDB] 팩 로드 실패 스킵: ${p} — ${e && e.message}`); }
    }
    // 시스템 용어 사전 1회 로드(실패해도 slug 폴백)
    try {
      let gl = null;
      if (useFetch) gl = await fetch(`${dir}_glossary.ko.json`).then(r => r.ok ? r.json() : null).catch(() => null);
      else { try { gl = JSON.parse(require('fs').readFileSync(`${dir}_glossary.ko.json`, 'utf8')); } catch (e) {} }
      if (gl) for (const k in _gloss) if (gl[k]) _gloss[k] = gl[k];
    } catch (e) { console.warn('[MonsterDB] 글로서리 로드 실패:', e && e.message); }
    // 특성 설명 사전 1회 로드(실패해도 칩은 비클릭으로 graceful)
    try {
      let td = null;
      if (useFetch) td = await fetch(`${dir}_trait_desc.ko.json?v=${_IIMG_VER}`).then(r => r.ok ? r.json() : null).catch(() => null);
      else { try { td = JSON.parse(require('fs').readFileSync(`${dir}_trait_desc.ko.json`, 'utf8')); } catch (e) {} }
      if (td) _traitDesc = td;
    } catch (e) { console.warn('[MonsterDB] 특성 설명 로드 실패:', e && e.message); }
    // 공통 능력 설명·주문 표기 사전 1회 로드(실패하면 설명 생략·영문값)
    try {
      const ld = async (u) => useFetch ? fetch(`${u}?v=${_IIMG_VER}`).then(r => r.ok ? r.json() : null).catch(() => null)
        : (() => { try { return JSON.parse(require('fs').readFileSync(u, 'utf8')); } catch (e) { return null; } })();
      const [lo, sm] = await Promise.all([ld(`${dir.replace(/creatures\/?$/, '')}derived/localize.ko.json`), ld(`${dir}_spell_meta.ko.json`)]);
      if (lo) _locDesc = lo;
      if (sm) _spMeta = sm;
    } catch (e) { console.warn('[MonsterDB] 공통 설명 로드 실패:', e && e.message); }
    // 크리처 토큰 아이콘 맵 1회 로드(실패해도 아이콘만 생략)
    try {
      const base = dir.replace(/creatures\/?$/, '');          // 'data/creatures/' → 'data/'
      _ICON_BASE = base + 'creature-icons/';
      if (useFetch) _iconMap = await fetch(`${base}creature_icon_map.json`).then(r => r.ok ? r.json() : null).catch(() => null);
      else { try { _iconMap = JSON.parse(require('fs').readFileSync(`${base}creature_icon_map.json`, 'utf8')); } catch (e) {} }
    } catch (e) { console.warn('[MonsterDB] 아이콘 맵 로드 실패:', e && e.message); }
    // 임베디드 아이템 FVTT 아이콘 사이드카(_id→img) 1회 로드(실패해도 타입별 기본 폴백)
    try {
      const base = dir.replace(/creatures\/?$/, '');
      _ITEM_ICON_BASE = base + 'icons/';
      if (useFetch) _itemImg = await fetch(`${dir}_item_icons.json?v=${_IIMG_VER}`).then(r => r.ok ? r.json() : null).catch(() => null);
      else { try { _itemImg = JSON.parse(require('fs').readFileSync(`${dir}_item_icons.json`, 'utf8')); } catch (e) {} }
      // 장비/주문 보강용 icon_map(플레이어 시트 공용)
      const ibase = dir.replace(/creatures\/?$/, '');
      if (useFetch) _iconLookup = await fetch(`${ibase}icon_map.json?v=${_IIMG_VER}`).then(r => r.ok ? r.json() : null).catch(() => null);
      else { try { _iconLookup = JSON.parse(require('fs').readFileSync(`${ibase}icon_map.json`, 'utf8')); } catch (e) {} }
    } catch (e) { console.warn('[MonsterDB] 아이템 아이콘 로드 실패:', e && e.message); }
    return _loaded;
  }
  // ─── 모험책·탈것·군대·완성 캐릭터(data/creatures/more/) — 목록만 먼저, 본문은 고를 때 팩 단위로 ──
  let _more = null, _moreP = null; const _packP = Object.create(null);
  const _moreGet = (dir, f) => (typeof window !== 'undefined' && typeof fetch === 'function')
    ? fetch(`${dir}more/${f}.json?v=${_IIMG_VER}`).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); })
    : Promise.resolve().then(() => JSON.parse(require('fs').readFileSync(`${dir}more/${f}.json`, 'utf8')));
  function loadMore(dir) {
    return _moreP = _moreP || _moreGet(dir || 'data/creatures/', 'index').then(j => {
      _more = { packs: j.packs, byId: Object.create(null), rows: j.rows.map(r => ({ id: r[0], pack: j.packs[r[1]].id, ko: r[2], en: r[3], level: r[4], rarity: r[5], sizeKo: SIZE_KO[r[6]] || '', type: r[7] })) };
      for (const r of _more.rows) _more.byId[r.id] = r;
      return _more;
    }).catch(e => { _moreP = null; throw e; });
  }
  async function ensure(id, dir) {
    if (_byId[id]) return true;
    dir = dir || 'data/creatures/';
    await loadMore(dir);
    const m = _more.byId[id]; if (!m) return false;
    await (_packP[m.pack] = _packP[m.pack] || _moreGet(dir, m.pack).then(j => {
      for (const c of j.rows) {
        if (_byId[c.id]) continue;
        c.more = true;
        if (typeof c.ko.description === 'number') c.ko.description = j.texts[c.ko.description];
        for (const it of c.items) { it._ko = { name: it.ko || it.name, description: it.d != null ? j.texts[it.d] : '' }; if (it.img && _itemImg) _itemImg[it._id] = it.img; }
        _byId[c.id] = c; _koById[c.id] = c.ko;          // all()에는 넣지 않는다(기본 목록 유지)
      }
    }).catch(e => { delete _packP[m.pack]; throw e; }));
    return !!_byId[id];
  }
  function _ingest(baseArr, koObj) {
    for (const c of (baseArr || [])) {
      let id = c.id;
      if (_byId[id]) id = `${id}--${(c.source || 'x').replace(/^pathfinder-/, '')}`; // 교차팩 충돌
      c.id = id;
      _byId[id] = c; _base.push(c);
      _koById[id] = (koObj && koObj[c.name]) || null;   // 이름→오버레이를 id에 고정
    }
    _loaded = true;
  }

  // ─── 헬퍼 ──────────────────────────────────────────────────────
  const _koOf = c => _koById[c.id] || null;                        // 생물 오버레이 (id 기준)
  const _koItem = (ent, it) => it._ko || (ent && ent.items && (ent.items[it.slug+'~'+it._id] || ent.items[it.slug])) || null;   // 같은 slug가 둘이면 '~번호' 칸을 먼저
  const _txt = (ko, en) => (ko && ko.trim()) ? ko : (en || '');   // KO 우선
  const SIZE_KO = { tiny: '초소형', sm: '소형', med: '중형', lg: '대형', huge: '거대형', grg: '초대형' };
  const SAVE_KO = { fortitude: '인내', reflex: '반사', will: '의지' };
  const ABIL_KO = { str: '근력', dex: '민첩', con: '건강', int: '지능', wis: '지혜', cha: '매력' };

  // ─── 조회 ──────────────────────────────────────────────────────
  function getCreature(id) { return _byId[id] || null; }
  function all() { return _base || []; }
  function search(q) {
    q = (q || '').toLowerCase();
    return (_base || []).filter(c => {
      const ent = _koOf(c);
      return c.name.toLowerCase().includes(q) || (ent && ent.name && ent.name.includes(q)) || c.id.includes(q);
    });
  }

  // ─── 머리(헤더) 접근자 ─────────────────────────────────────────
  function name(c) { const e = _koOf(c); return { ko: (e && e.name) || c.name, en: c.name }; }
  function level(c) { return c.system?.details?.level?.value ?? 0; }
  function traits(c) {
    const t = c.system?.traits || {};
    return { rarity: t.rarity || 'common', size: t.size?.value || 'med',
             sizeKo: SIZE_KO[t.size?.value] || '', value: t.value || [] };
  }
  function abilities(c) {
    const a = c.system?.abilities || {};
    return ['str', 'dex', 'con', 'int', 'wis', 'cha'].map(k => ({
      key: k, ko: ABIL_KO[k], mod: a[k]?.mod ?? 0
    }));
  }
  function ac(c) { return c.system?.attributes?.ac?.value ?? 10; }
  function hp(c) {
    const h = c.system?.attributes?.hp || {};
    const e = _koOf(c);
    return { value: h.value ?? h.max ?? 0, max: h.max ?? 0, details: _txt(e?.hpdetails, h.details) };
  }
  function perception(c) {
    const p = c.system?.perception || {}; const e = _koOf(c);
    return { mod: p.mod ?? 0, senses: p.senses || [], details: _txt(e?.perception, p.details) };
  }
  function saves(c) {
    const s = c.system?.saves || {};
    return ['fortitude', 'reflex', 'will'].map(k => ({ key: k, ko: SAVE_KO[k], mod: s[k]?.value ?? 0 }));
  }
  function speeds(c) {
    const sp = c.system?.attributes?.speed || {};
    const out = [{ type: 'land', value: sp.value ?? 0 }];
    for (const o of (sp.otherSpeeds || [])) out.push({ type: o.type, value: o.value });
    return out;
  }
  function skills(c) {
    const sk = c.system?.skills || {};
    const kd = (_koOf(c) || {}).skillsd || {};
    return Object.entries(sk).map(([k, v]) => { const d = kd[k] || (c.more ? v : {}); return { key: k, mod: v.base ?? 0, rank: v.rank, note: d.note || '', special: d.special || [] }; });
  }

  // ─── 임베디드(타격/능력/주문) 접근자 ──────────────────────────
  function _items(c, type) { return (c.items || []).filter(i => i.type === type); }

  // 타격(melee=근/원 공용) → 타격 카드용
  function strikes(c) {
    const e = _koOf(c);
    return _items(c, 'melee').map(it => {
      const s = it.system || {};
      const damage = Object.values(s.damageRolls || {}).map(d => ({ formula: d.damage, type: d.damageType, category: d.category }));
      const ko = _koItem(e, it);
      return {
        id: it._id, slug: it.slug,
        name: { ko: (ko && ko.name) || it.name, en: it.name },
        bonus: s.bonus?.value ?? 0,
        damage,                                   // [{formula:'1d6', type:'piercing'}]
        range: s.range?.increment || null,        // 원거리만
        reload: s.reload?.value || null,
        traits: s.traits?.value || [],
        effects: s.attackEffects?.value || []     // 라이더(조건/행동 slug)
      };
    });
  }

  // 능력(action) → 카드용
  function abilitiesList(c) {
    const e = _koOf(c);
    return _items(c, 'action').map(it => {
      const s = it.system || {}; const ko = _koItem(e, it);
      return {
        id: it._id, slug: it.slug,
        name: { ko: (ko && ko.name) || it.name, en: it.name },
        actionType: s.actionType?.value || 'passive',  // passive/reaction/free/action
        actions: s.actions?.value ?? null,             // 1/2/3
        frequency: s.frequency || null,
        traits: s.traits?.value || [],
        desc: { ko: _txt(ko && ko.description, s.description?.value), en: s.description?.value || '' }
      };
    });
  }

  // 시전(spellcastingEntry + 소속 spell) → 블록 묶음. 랭크는 Foundry와 같게: 준비 칸 > 고양 랭크 > 캔트립·집중 자동 고양 > 기본
  function spellcasting(c) {
    const e = _koOf(c), lv = level(c);
    const entries = _items(c, 'spellcastingEntry').map(en => {
      const s = en.system || {}; const ko = _koItem(e, en);
      return {
        id: en._id, slug: en.slug,
        name: { ko: (ko && ko.name) || en.name, en: en.name },
        tradition: s.tradition?.value || '',
        prepType: s.prepared?.value || '',
        dc: s.spelldc?.dc ?? null,
        attack: s.spelldc?.value ?? null,
        auto: s.autoHeightenLevel?.value || Math.max(1, Math.min(10, Math.ceil(lv / 2))),
        slots: s.slots || {},
        spells: []
      };
    });
    const byEntry = Object.create(null);
    for (const e2 of entries) byEntry[e2.id] = e2;
    let rit = null;
    for (const it of _items(c, 'spell')) {
      const s = it.system || {}; const loc = s.location?.value;
      let target = byEntry[loc];
      if (!target && s.ritual) target = rit = rit || { id: 'rituals', slug: 'rituals', name: { ko: '의식', en: 'Rituals' }, prepType: 'ritual', dc: c.system?.spellcasting?.rituals?.dc ?? null, attack: null, auto: 0, slots: {}, spells: [] };
      if (!target) target = entries[0];
      if (!target) continue;
      const ko = _koItem(e, it), tr = (s.traits && s.traits.value) || [], base = s.level?.value ?? 0;
      const cantrip = tr.includes('cantrip'), focus = tr.includes('focus') || target.prepType === 'focus';
      const sp = {
        id: it._id, slug: it.slug,
        name: { ko: (ko && ko.name) || it.name, en: it.name },
        rank: cantrip ? 0 : (s.location?.heightenedLevel || (focus ? Math.max(base, target.auto) : base)),
        // 박스+클릭 펼침(능력 카드와 동일)용 메타/설명 — 이전엔 칩이라 이름만 담았음.
        desc: { ko: _txt(ko && ko.description, s.description?.value), en: s.description?.value || '' },
        traits: tr,
        uses: s.location?.uses?.max || 0,
        time: (s.time && s.time.value) || '',
        range: (s.range && s.range.value) || '',
        area: s.area || null,
        duration: (s.duration && s.duration.value) || '',
        sustained: !!(s.duration && s.duration.sustained),
        target: (s.target && s.target.value) || '',
        cost: (s.cost && s.cost.value) || '',
        ritual: s.ritual || null,
        defense: s.defense || null
      };
      if (target.prepType === 'prepared') {            // 준비한 칸마다 한 줄(같은 주문 여러 칸은 ×N)
        const n = {};
        for (const k in target.slots) for (const p of target.slots[k].prepared || []) if (p && p.id === it._id) { const r = +k.slice(4); n[r] = (n[r] || 0) + 1; }
        const rs = Object.keys(n);
        if (rs.length) { for (const r of rs) target.spells.push(Object.assign({}, sp, { rank: +r, times: n[r] })); continue; }
      }
      target.spells.push(sp);
    }
    if (rit) entries.push(rit);
    return entries;
  }

  // 전체 머지 뷰 (디버그/직렬화용)
  function view(id) {
    const c = getCreature(id); if (!c) return null;
    return {
      id: c.id, name: name(c), level: level(c), traits: traits(c),
      abilities: abilities(c), ac: ac(c), hp: hp(c), perception: perception(c),
      saves: saves(c), speeds: speeds(c), skills: skills(c),
      strikes: strikes(c), abilitiesList: abilitiesList(c), spellcasting: spellcasting(c)
    };
  }

  // ─── @참조(Foundry inline) → 한글 렌더 ─────────────────────────
  const DMG_KO = { piercing:'관통', slashing:'참격', bludgeoning:'타격', fire:'화염', cold:'냉기', acid:'산성', electricity:'전기', sonic:'음파', mental:'정신', poison:'독', void:'공허', spirit:'영혼', vitality:'활력', force:'역장', bleed:'출혈', untyped:'', precision:'정밀' };
  const SAVE_KO2 = { fortitude:'인내', reflex:'반사', will:'의지' };
  function _esc(s){ return String(s==null?'':s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
  function resolveFoundryRefs(html){
    if(!html) return '';
    let s = String(html);
    // 공통 능력(잡기·정신감응 등) 설명을 사전에서 채운다
    s = s.replace(/<p>\s*@Localize\[([^\]]+)\]\s*<\/p>/g, (m,k)=> _locDesc[k]!=null?String(_locDesc[k]):'')
         .replace(/@Localize\[([^\]]+)\]/g, (m,k)=> _locDesc[k]!=null?String(_locDesc[k]):'');
    // FVTT 전용 '효과 부여'·저널 링크·@Embed 문단 제거(패스포지에 해당 기능 없음 → 죽은 텍스트)
    s = s.replace(/(<hr\s*\/?>\s*)?<p>(?:\s*@UUID\[Compendium\.pf2e\.(?:[a-z-]*-effects\.Item|journals\.JournalEntry)[^\]]*\](?:\{[^}]*\})?\s*[,;·]?)+\s*<\/p>\s*/g, '');
    s = s.replace(/(<hr\s*\/?>\s*)?<p>\s*@Embed\[[^\]]+\](?:\{[^}]*\})?\s*<\/p>\s*/g, '');
    // 인라인 굴림 매크로 [[/gmr 1d4 #hours]]{라벨} → 라벨, 없으면 주사위식([type]→한글 피해유형)
    s = s.replace(/\[\[((?:[^\[\]]|\[[^\]]*\])*)\]\](?:\{([^}]*)\})?/g, (m,body,label)=>{
      if(label) return `<span class="ref-roll">${_esc(label)}</span>`;
      let dice = body.replace(/^\s*\/[a-z]+\s*/i,'').replace(/#[^\s\]]*/g,'').replace(/\{([^}]*)\}/g,'$1');
      dice = dice.replace(/\[([a-z, -]+)\]/g, (mm,tys)=>' '+tys.split(',').map(t=>DMG_KO[t.trim()]!==undefined?DMG_KO[t.trim()]:t.trim()).filter(Boolean).join(' '));
      dice = dice.replace(/\s+/g,' ').trim();
      return `<span class="ref-roll">${_esc(dice||body)}</span>`;
    });
    s = s.replace(/@Damage\[((?:[^\[\]]|\[[^\]]*\])*)\](\{[^}]*\})?/g, (m,body)=>{
      const parts=body.split(/,(?![^\[]*\])/).map(p=>{ const mm=p.match(/\(?\s*([0-9dD()+\-* ]+?)\s*\)?\s*\[([^\]]+)\]/);
        if(!mm) return p.replace(/[\[\]]/g,' ').trim();
        const types=mm[2].split(',').map(t=>t.trim()); const persistent=types.includes('persistent');
        const dts=types.filter(t=>t!=='persistent').map(t=>DMG_KO[t]!==undefined?DMG_KO[t]:t).filter(Boolean);
        return `${mm[1].trim()} ${persistent?'지속 ':''}${dts.join(' ')}`.replace(/\s+/g,' ').trim(); });
      return `<span class="ref-dmg">${parts.join(' + ')}</span>`; });
    s = s.replace(/@Check\[([^\]]+)\](\{[^}]*\})?/g, (m,body)=>{ const type=Object.keys(SAVE_KO2).find(k=>new RegExp('\\b'+k+'\\b').test(body))||''; const dc=(body.match(/dc:(\d+)/)||[])[1]; const basic=/basic/.test(body)?'기본 ':''; return `<span class="ref-check">${dc?`DC ${dc} `:''}${basic}${SAVE_KO2[type]||type}</span>`; });
    s = s.replace(/@UUID\[([^\]]+)\](?:\{([^}]*)\})?/g, (m,uuid,label)=>{
      if(!label) return '';
      if(/conditionitems/.test(uuid)){ const c=_gloss.condition[label.toLowerCase().replace(/\s+/g,'-')]; if(c) label=c; }  // 상태이상 @UUID 라벨 한글화
      return `<span class="ref-link">${_esc(label)}</span>`;
    });
    s = s.replace(/@Template\[([^\]]+)\](\{[^}]*\})?/g, (m,body)=>{ const d=(body.match(/distance:(\d+)/)||[])[1]; const SH={emanation:'발산',burst:'폭발',cone:'원뿔',line:'직선'}; const ty=(body.match(/type:(\w+)/) || body.match(/^\s*(emanation|burst|cone|line)\b/) || [])[1]; return `<span class="ref-area">${d||''}피트 ${SH[ty]||ty||''}</span>`; });
    // 라벨 없는 상태 링크(@link[conditions.frightened], …{1}) → 이름을 채운다
    s = s.replace(/@link\[conditions\.([a-z-]+)\](?:\{(\d*)\})?(?!\{)/g, (m,k,n)=> _gloss.condition[k] ? _gloss.condition[k]+(n?' '+n:'') : m);
    s = s.replace(/@Localize\[[^\]]+\]/g,'');
    s = s.replace(/@[A-Za-z]+\[[^\]]*\](?:\{([^}]*)\})?/g, (m,l)=> l||'');
    return s;
  }
  // 행동비용 글리프 (Pathfinder2eActions 폰트: 1/2/3=행동, F=자유, R=반응)
  function _glyph(a){ const x=String(a==null?'':a).toLowerCase(); return ({reaction:'R',free:'F','1':'1','2':'2','3':'3'})[x]||''; }
  function _actGlyph(ab){
    const ch=_glyph(ab.actions!=null?ab.actions:ab.actionType);
    return ch?`<span class="action-glyph">${ch}</span>`:'';
  }
  // 주문 메타 한 줄(시전/사거리/영역/대상/지속/방어) — 플레이어 시트 주문 상세와 동형. 값 있는 항목만.
  const _AREA_KO={emanation:'발산',burst:'폭발',cone:'원뿔',line:'직선',square:'사각',cube:'정육면체',cylinder:'원기둥',aura:'오라'};
  function _spellMetaLine(sp){
    const m=[], ko=(n,v)=>(_spMeta[n]&&_spMeta[n][v])||v;
    if(sp.time){ const ch=_glyph(sp.time); m.push(`<b>시전</b> ${ch?`<span class="action-glyph">${ch}</span>`:_esc(ko('time',sp.time))}`); }
    if(sp.range) m.push(`<b>사거리</b> ${_esc(ko('range',sp.range))}`);
    if(sp.area && sp.area.value!=null) m.push(`<b>영역</b> ${_esc(String(sp.area.value))}피트 ${_esc(_AREA_KO[sp.area.type]||sp.area.type||'')}`);
    if(sp.target) m.push(`<b>대상</b> ${_esc(ko('target',sp.target))}`);
    if(sp.duration||sp.sustained) m.push(`<b>지속</b> ${[sp.sustained?'유지':'',sp.duration?_esc(ko('duration',sp.duration)):''].filter(Boolean).join(', ')}`);
    if(sp.cost) m.push(`<b>비용</b> ${_esc(ko('cost',sp.cost))}`);
    if(sp.ritual){ const p=sp.ritual.primary||{}, q=sp.ritual.secondary||{}; if(p.check) m.push(`<b>주 판정</b> ${_esc(ko('ritual',p.check))}`); if(q.casters) m.push(`<b>보조 시전자</b> ${_esc(q.casters)}명${q.checks?` (${_esc(ko('ritual',q.checks))})`:''}`); }
    if(sp.defense && sp.defense.save && sp.defense.save.statistic) m.push(`<b>방어</b> ${sp.defense.save.basic?'기본 ':''}${_esc(_g('save',sp.defense.save.statistic))}`);
    return m.length?`<div class="mon-spell-meta">${m.join(', ')}</div>`:'';
  }
  // 면역/저항/약점 enum 한글화 (피해형 → 상태이상 → 특성 → slug)
  function _resName(slug){
    if(DMG_KO[slug]!==undefined && DMG_KO[slug]) return DMG_KO[slug];
    if(_spMeta.iwr && _spMeta.iwr[slug]) return _spMeta.iwr[slug];
    if(_gloss.condition[slug]) return _gloss.condition[slug];
    return _g('trait',slug);
  }

  // ─── 스탯블록 HTML 렌더 (FVTT 양피지 카드 스타일) ───────────────
  const _sign=n=>`${n>=0?'+':''}${n}`;
  const KIND_KO={npc:'크리처',hazard:'위험요소',vehicle:'탈것',army:'군대',character:'캐릭터',familiar:'사역마'};
  const SPK={land:'',fly:'비행 ',swim:'수영 ',climb:'등반 ',burrow:'굴착 ','Air Walk':'공중 걷기 ','Spider Climb':'거미 등반 ','Freedom Of Movement':'자유로운 이동 ',Paddler:'물갈퀴질 '};
  // 정예·약화 조정: Foundry와 같은 값(HP는 레벨별, 나머지 ±2, 레벨 ±1)
  const _ADJ_HP={elite:[[20,30],[5,20],[2,15],[-99,10]],weak:[[21,-30],[6,-20],[3,-15],[-99,-10]]};
  function _adjust(v,kind){
    if(kind!=='elite'&&kind!=='weak') return v;
    const s=kind==='elite'?2:-2, lv=v.level, dh=_ADJ_HP[kind].find(x=>lv>=x[0])[1];
    v.level=kind==='elite'?(lv<=0?lv+2:lv+1):(lv===1?-1:lv-1);
    v.ac+=s; v.hp={...v.hp,value:Math.max(1,v.hp.value+dh)};
    v.saves.forEach(x=>x.mod+=s); v.perception.mod+=s;
    v.skills.forEach(x=>{ x.mod+=s; x.special=x.special.map(y=>({...y,base:y.base+s})); });
    v.lores.forEach(x=>x.mod+=s);
    v.strikes.forEach(x=>{ x.bonus+=s; if(x.damage[0]) x.damage[0].adj=s; });
    v.spellcasting.forEach(x=>{ if(x.dc!=null)x.dc+=s; if(x.attack!=null)x.attack+=s; });
    return v;
  }
  function _iwrTxt(list,val){ return (list||[]).map(x=>{ let t=_esc(_resName(x.type)); if(val&&x.value!=null) t+=' '+x.value;
    const nm=q=>_esc(_resName(typeof q==='string'?q:(q&&(q.label||q.type))||''));
    const ex=(x.exceptions||[]).map(nm).filter(Boolean), dv=(x.doubleVs||[]).map(nm).filter(Boolean);
    if(ex.length) t+=` (${ex.join(', ')} 제외)`; if(dv.length) t+=` (${dv.join(', ')}에는 두 배)`; return t; }); }
  // 피해식 + 조정값: '2d6+5'에 +2 → '2d6+7'
  function _dmgAdj(f,n){ if(!n) return f; const m=String(f).match(/^(.*?)([+-]\s*\d+)?$/); const k=(m[2]?+m[2].replace(/\s/g,''):0)+n; return m[1]+(k?_sign(k):''); }
  // name: 'ko' 한글 이름만(도감), 'en' 영어 이름만(도감의 영어 화면), 없으면 한글 이름 아래 영어 이름(규칙 찾기)
  function _head(c,v,name){
    const ico=creatureIcon(c), k=KIND_KO[c.type]||KIND_KO.npc;
    return `<div class="mon-head">${ico?`<img class="mon-portrait" src="${ico}" alt="" loading="lazy">`:`<div class="mon-portrait mon-portrait-ph"><pf-icon name=paw></pf-icon></div>`}`+
      `<div class="mon-titles"><div class="mon-name">${_esc(name==='en'&&v.name.en||v.name.ko)}</div>${name?'':`<div class="mon-en">${_esc(v.name.en)}</div>`}</div>`+
      `<div class="mon-lv"><span>${k}</span><b>${v.level}</b></div></div>`;
  }
  function _traitRow(v,extra){
    const t=(extra||[]).map(x=>`<span class="mon-trait">${_esc(x)}</span>`);
    if(v.traits.rarity!=='common') t.push(`<span class="mon-trait rar-${v.traits.rarity}">${_esc(RARITY_KO[v.traits.rarity]||v.traits.rarity)}</span>`);
    if(v.traits.sizeKo) t.push(`<span class="mon-trait">${_esc(v.traits.sizeKo)}</span>`);
    v.traits.value.forEach(x=>t.push(_traitChip(x)));
    return t.length?`<div class="mon-traits">${t.join('')}</div>`:'';
  }
  const _tile=(l,val,cls)=>`<div class="mon-stat${cls?' '+cls:''}"><div class="mon-stat-lbl">${l}</div><div class="mon-stat-val">${val}</div></div>`;
  const _line=(l,t)=>t?`<div class="mon-line"><b>${l}</b> ${t}</div>`:'';
  const _plain=h=>resolveFoundryRefs(h||'').replace(/^\s*<p>([\s\S]*)<\/p>\s*$/,(m,x)=>/<p>/.test(x)?m:x).trim();
  const _note=t=>!t?'':/<[a-z]/i.test(t)?_plain(t):_esc(t);
  const _block=(l,h)=>h?`<div class="mon-rule"><b>${l}</b><div>${resolveFoundryRefs(h)}</div></div>`:'';
  function _desc(e,open){
    let h=''; const d=e&&e.description?resolveFoundryRefs(e.description):'', g=e&&e.gmnotes?resolveFoundryRefs(e.gmnotes):'';
    if(d.replace(/<[^>]+>/g,'').trim()) h+=`<details class="mon-ab mon-desc"${open?' open':''}><summary class="mon-ab-hd"><span class="mon-ab-name">설명</span><span class="mon-ab-caret">▾</span></summary><div class="mon-ab-bd">${d}</div></details>`;
    if(g.replace(/<[^>]+>/g,'').trim()) h+=`<details class="mon-ab mon-desc"><summary class="mon-ab-hd"><span class="mon-ab-name">마스터 메모</span><span class="mon-ab-caret">▾</span></summary><div class="mon-ab-bd">${g}</div></details>`;
    return h;
  }
  function _iwrLine(a){
    const d=[],p=(l,x)=>{ if(x.length) d.push(`<b>${l}</b> ${x.join(', ')}`); };
    p('면역',_iwrTxt(a.immunities)); p('저항',_iwrTxt(a.resistances,1)); p('약점',_iwrTxt(a.weaknesses,1));
    return d.length?`<div class="mon-line">${d.join('; ')}</div>`:'';
  }
  // 소지품(무기·방어구·장비): 이름과 수량, 설명이 있으면 펼침
  const GEAR=new Set(['weapon','armor','shield','equipment','consumable','ammo','treasure','backpack','book','kit']);
  function gear(c){ const e=_koOf(c); return (c.items||[]).filter(i=>GEAR.has(i.type)).map(i=>{ const k=_koItem(e,i); return {type:i.type,name:(k&&k.name)||i.name,qty:i.system?.quantity||1,desc:c.more?(k&&k.description)||'':''}; }); }
  function _gearSec(c){
    const g=gear(c); if(!g.length) return '';
    const nm=x=>_esc(x.name)+(x.qty>1?` ×${x.qty}`:'');
    let h=`<div class="mon-sec"><div class="mon-sec-hd">소지품</div>`;
    const a=g.filter(x=>!x.desc), b=g.filter(x=>x.desc);
    if(a.length) h+=`<div class="mon-line mon-gear">${a.map(nm).join(', ')}</div>`;
    for(const x of b) h+=`<details class="mon-ab"><summary class="mon-ab-hd"><span class="mon-ab-name">${nm(x)}</span><span class="mon-ab-caret">▾</span></summary><div class="mon-ab-bd">${resolveFoundryRefs(x.desc)}</div></details>`;
    return h+'</div>';
  }
  function lores(c){ const e=_koOf(c); return _items(c,'lore').map(i=>{ const k=_koItem(e,i); return {name:(k&&k.name)||i.name,mod:i.system?.mod?.value??0}; }); }

  function _strikeSec(c,v,e){
    if(!v.strikes.length) return '';
    const _abMap={}; (c.items||[]).forEach(i=>{ const k=_koItem(e,i); if(i.slug&&k&&k.name) _abMap[i.slug]=_abMap[i.slug.replace(/-s-/g,'s-')]=k.name; }); (v.abilitiesList||[]).forEach(a=>{ if(a.slug) _abMap[a.slug]=a.name.ko; });
    const _effKo=s=> _abMap[s] || _abMap[s.normalize('NFD').replace(/[\u0300-\u036f]/g,'')] || _gloss.attackEffect[s] || _gloss.condition[s] || _g('trait',s);
    const CAT={persistent:'지속 ',splash:'방사 ',precision:'정밀 '};
    let h=`<div class="mon-sec"><div class="mon-sec-hd">공격</div>`;
    for(const st of v.strikes){
      const dmg=st.damage.filter(d=>d.formula).map(d=>`${_dmgAdj(d.formula,d.adj)} ${CAT[d.category]||''}${DMG_KO[d.type]!==undefined&&DMG_KO[d.type]?DMG_KO[d.type]:(!d.type||d.type==='untyped'?'피해':_resName(d.type))}`).join(' + ');
      const eff=(st.effects||[]).map(s=>_esc(_effKo(s)));
      const map=st.traits.includes('agile')?4:5;
      h+=`<div class="mon-strike">`;
      h+=`<div class="mon-strike-hd"><img class="mon-ico" src="${itemIcon(st,'melee')}" alt="" loading="lazy"><span class="mon-strike-type">${st.range?'원거리':'근접'}</span><span class="mon-strike-name">${_esc(st.name.ko)}</span><span class="mon-strike-atk">${_sign(st.bonus)}${c.type==='hazard'?'':` <small title="다중 공격 페널티를 넣은 둘째와 셋째 공격">${_sign(st.bonus-map)} / ${_sign(st.bonus-2*map)}</small>`}</span></div>`;
      h+=`<div class="mon-strike-bd"><span class="mon-strike-dmg">${dmg||'—'}</span>`;
      if(st.range) h+=`<span class="mon-strike-rng">사거리 ${st.range}피트${st.reload!=null?`, 재장전 ${_esc(st.reload)}`:''}</span>`;
      h+=`</div>`;
      if(st.traits.length||eff.length) h+=`<div class="mon-strike-tr">${st.traits.map(t=>_traitChip(t,'sm')).join('')}${eff.length?`<span class="mon-plus">＋ ${eff.join(', ')}</span>`:''}</div>`;
      h+=`</div>`;
    }
    return h+`</div>`;
  }
  // 시전(주문) — 공격/능력처럼 박스 + 클릭 펼침(설명·메타)
  function _castSec(c,v){
    let h='';
    for(const sc of v.spellcasting){
      const fp=sc.prepType==='focus'&&c.system?.resources?.focus?.max;
      h+=`<div class="mon-sec"><div class="mon-sec-hd">${_esc(sc.name.ko)}${sc.dc!=null?`<span class="mon-sc-dc">DC ${sc.dc}</span>`:''}${sc.attack!=null?`<span class="mon-sc-dc">명중 ${_sign(sc.attack)}</span>`:''}${fp?`<span class="mon-sc-dc">집중 점수 ${fp}</span>`:''}</div>`;
      const byRank={};
      sc.spells.forEach(sp=>{ (byRank[sp.rank]=byRank[sp.rank]||[]).push(sp); });
      Object.keys(byRank).map(Number).sort((a,b)=>b-a).forEach(r=>{
        const n=sc.prepType==='spontaneous'&&r>0&&sc.slots['slot'+r]?.max;
        h+=`<div class="mon-spell-rankhd">${r===0?`캔트립 (${sc.auto}랭크)`:r+'랭크'}${n?` (칸 ${n}개)`:''}</div>`;
        for(const sp of byRank[r]){
          const spico=`<img class="mon-ico mon-ico-sm" src="${itemIcon(sp,'spell')}" alt="" loading="lazy">`;
          const ch=_glyph(sp.time);
          const gl=ch?`<span class="mon-ico mon-ico-glyph action-glyph mon-sp-glyph">${ch}</span>`:'';
          const trs=(sp.traits||[]).map(t=>_traitChip(t,'sm')).join('');
          const meta=_spellMetaLine(sp);
          const desc=sp.desc.ko?resolveFoundryRefs(sp.desc.ko):'';
          const nm=_esc(sp.name.ko)+(sp.times>1?` ×${sp.times}`:'')+(sp.uses>1&&sp.uses<99?` <small>1일 ${sp.uses}회</small>`:'');
          if(desc||meta) h+=`<details class="mon-ab"><summary class="mon-ab-hd">${spico}${gl}<span class="mon-ab-name">${nm}</span>${trs}<span class="mon-ab-caret">▾</span></summary><div class="mon-ab-bd">${meta}${desc}</div></details>`;
          else h+=`<div class="mon-ab no-desc"><div class="mon-ab-hd">${spico}${gl}<span class="mon-ab-name">${nm}</span>${trs}</div></div>`;
        }
      });
      h+=`</div>`;
    }
    return h;
  }
  const PER_KO={turn:'턴마다',round:'라운드마다',day:'하루',hour:'1시간에',minute:'1분에',PT1M:'1분에',PT10M:'10분에',PT1H:'1시간에',PT24H:'24시간에',P1W:'일주일에',P1M:'한 달에',P1Y:'1년에'};
  // 능력(행동) 카드 (설명 있으면 펼침 아코디언)
  function _abilSec(v,title){
    if(!v.abilitiesList.length) return '';
    let h=`<div class="mon-sec"><div class="mon-sec-hd">${title||'능력'}</div>`;
    for(const ab of v.abilitiesList){
      // 아이콘: 테마 매칭되면 이미지, 아니면 깔끔한 행동비용 글리프 배지(밋밋한 기본 대신)
      const themed=_abilThemeIcon((ab.name.en||'').toLowerCase());
      const ch=_glyph(ab.actions!=null?ab.actions:ab.actionType);
      const ico = themed
        ? `<img class="mon-ico" src="${_ITEM_ICON_BASE+themed}?v=${_IIMG_VER}" alt="" loading="lazy">`
        : (ch ? `<span class="mon-ico mon-ico-glyph action-glyph">${ch}</span>`
              : `<img class="mon-ico" src="${itemIcon(ab,'action')}" alt="" loading="lazy">`);
      const g = themed ? _actGlyph(ab) : '';   // 테마 이미지일 때만 행동경제 글리프 별도 표기(배지면 중복 생략)
      const trs=(ab.traits||[]).map(t=>_traitChip(t,'sm')).join('');
      const fr=ab.frequency&&ab.frequency.max?`<div class="mon-spell-meta"><b>빈도</b> ${PER_KO[ab.frequency.per]||''} ${ab.frequency.max}회</div>`:'';
      const desc=ab.desc.ko?resolveFoundryRefs(ab.desc.ko):'';
      if(desc) h+=`<details class="mon-ab"><summary class="mon-ab-hd">${ico}${g}<span class="mon-ab-name">${_esc(ab.name.ko)}</span>${trs}<span class="mon-ab-caret">▾</span></summary><div class="mon-ab-bd">${fr&&!/빈도/.test(desc)?fr:''}${desc}</div></details>`;
      else h+=`<div class="mon-ab no-desc"><div class="mon-ab-hd">${ico}${g}<span class="mon-ab-name">${_esc(ab.name.ko)}</span>${trs}</div></div>`;
    }
    return h+`</div>`;
  }
  const _num=x=>typeof x==='number'?x:(x&&typeof x==='object'?(x.value??null):(x==null||x===''?null:+x));

  function _npc(c,v,e){
    const a=c.system.attributes||{}, sd=e?.savesd||{}, sv=c.system.saves||{};
    let h=_traitRow(v,v.adj?[v.adj==='elite'?'정예':'약화']:null);
    h+=`<div class="mon-def">${_tile('AC',v.ac,'mon-ac')}${_tile('HP',v.hp.value,'mon-hp')}${v.saves.map(s=>_tile(s.ko,_sign(s.mod))).join('')}${_tile('지각',_sign(v.perception.mod))}</div>`;
    h+=`<div class="mon-abils">${v.abilities.map(x=>`<div class="mon-abil"><div class="mon-abil-k">${x.ko}</div><div class="mon-abil-v">${_sign(x.mod)}</div></div>`).join('')}</div>`;
    const senses=v.perception.senses.map(s=>_esc(_g('sense',s.type))+(s.acuity&&s.acuity!=='precise'&&s.range!=null?`(${s.acuity==='vague'?'막연':'부정확'})`:'')+(s.range!=null&&isFinite(s.range)?` ${s.range}피트`:''));
    const more=e?.speeds?`; ${_esc(e.speeds)}`:'';
    h+=`<div class="mon-lines">`;
    if(e?.blurb) h+=`<div class="mon-line mon-blurb">${_esc(e.blurb)}</div>`;
    h+=_line('이동',v.speeds.filter(s=>s.value||s.type==='land').map(s=>`${SPK[s.type]!==undefined?SPK[s.type]:s.type+' '}${s.value}피트`).join(', ')+more);
    h+=_line('감각',[senses.join(', '),v.perception.details?_esc(v.perception.details):''].filter(Boolean).join('; '));
    const lg=(c.system.details?.languages?.value||[]).map(x=>_esc(_g('language',x)));
    h+=_line('언어',[lg.join(', '),e?.languages?_esc(e.languages):''].filter(Boolean).join('; '));
    h+=_line('AC 비고',e?.acdetails?_esc(e.acdetails):'');
    h+=_line('내성 비고',[e?.allsaves||'',...['fortitude','reflex','will'].map(k=>{ const t=c.more?sv[k]?.saveDetail:sd[k]; return t?`${SAVE_KO[k]} ${t}`:''; })].filter(Boolean).map(_esc).join('; '));
    const hard=_num(a.hardness); if(hard) h+=_line('경도',hard);
    h+=_iwrLine(a);
    h+=_line('HP 비고',_note(v.hp.details));
    h+=`</div>`;
    const chips=v.skills.map(s=>`<span class="mon-skill">${_esc(_g('skill',s.key))} <b>${_sign(s.mod)}</b>${[...s.special.map(x=>`${_esc(x.label)} ${_sign(x.base)}`),s.note?_esc(s.note):''].filter(Boolean).map(x=>` <small>(${x})</small>`).join('')}</span>`)
      .concat(v.lores.map(s=>`<span class="mon-skill">${_esc(s.name)} <b>${_sign(s.mod)}</b></span>`));
    if(chips.length) h+=`<div class="mon-skills">${chips.join('')}</div>`;
    return h+_strikeSec(c,v,e)+_castSec(c,v)+_abilSec(v)+_gearSec(c)+_desc(e);
  }
  function _hazard(c,v,e){
    const s=c.system, a=s.attributes||{}, st=_num(a.stealth), hard=_num(a.hardness), max=v.hp.max||v.hp.value;
    let h=_traitRow({...v,traits:{...v.traits,sizeKo:''}},[s.details?.isComplex?'복합':'단순']);
    const t=[]; if(st!=null) t.push(_tile('은신 DC',st+10));
    if(a.ac?.value) t.push(_tile('AC',a.ac.value,'mon-ac'));
    v.saves.forEach(x=>{ if(x.mod) t.push(_tile(x.ko,_sign(x.mod))); });
    if(hard) t.push(_tile('경도',hard));
    if(max) t.push(_tile('HP',max,'mon-hp'),_tile('BT',Math.floor(max/2)));
    if(t.length) h+=`<div class="mon-def">${t.join('')}</div>`;
    h+=`<div class="mon-lines">`;
    if(st!=null||e?.stealth) h+=_line('은신',[st!=null?_sign(st):'',_plain(e?.stealth)].filter(Boolean).join(' '));
    h+=_iwrLine(a)+_line('HP 비고',_note(v.hp.details))+`</div>`;
    h+=_block('설명',e?.description)+_block('무력화',e?.disable);
    h+=_strikeSec(c,v,e)+_castSec(c,v)+_abilSec(v)+_block('일과',e?.routine)+_block('재설정',e?.reset);
    return h+_gearSec(c)+(e?.gmnotes?_desc({gmnotes:e.gmnotes}):'');
  }
  function _vehicle(c,v,e){
    const s=c.system, a=s.attributes||{}, sp=s.details?.space||{}, max=v.hp.max||0;
    let h=_traitRow(v);
    h+=`<div class="mon-def">${_tile('AC',a.ac?.value??0,'mon-ac')}${_tile('인내',_sign(s.saves?.fortitude?.value??0))}${_num(a.hardness)?_tile('경도',_num(a.hardness)):''}${_tile('HP',max,'mon-hp')}${_tile('BT',Math.floor(max/2))}</div><div class="mon-lines">`;
    h+=_line('가격',s.details?.price?`금화 ${s.details.price}`:'');
    if(sp.long||sp.wide||sp.high) h+=_line('공간',`길이 ${sp.long||0}피트, 너비 ${sp.wide||0}피트, 높이 ${sp.high||0}피트`);
    h+=_line('승무원',_esc(e?.crew||''))+_line('승객',_esc(e?.passengers||''))+_line('조종 판정',_esc(e?.piloting||''))+_line('속도',_esc(e?.speeds||''));
    const cd=_num(a.collisionDC), dm=a.collisionDamage?.value;
    if(dm||cd) h+=_line('충돌',[dm?`${_esc(dm)} 피해`:'',cd?`DC ${cd}`:''].filter(Boolean).join(', '));
    h+=_iwrLine(a)+_line('HP 비고',_note(v.hp.details))+`</div>`;
    return h+_strikeSec(c,v,e)+_abilSec(v)+_gearSec(c)+_desc(e,true);
  }
  const ARMY_KO={infantry:'보병',cavalry:'기병',skirmisher:'척후병',siege:'공성'};
  function _army(c,v,e){
    const s=c.system, a=s.attributes||{}, w=s.weapons||{};
    const t={...v,traits:{...v.traits,sizeKo:'',value:v.traits.value.filter(x=>!ARMY_KO[x])}};
    let h=_traitRow(t,v.traits.value.filter(x=>ARMY_KO[x]).map(x=>ARMY_KO[x]));
    h+=`<div class="mon-def">${_tile('AC',a.ac?.value??0,'mon-ac')}${_tile('HP',a.hp?.max??0,'mon-hp')}${_tile('기동',_sign(s.saves?.maneuver??0))}${_tile('사기',_sign(s.saves?.morale??0))}${_tile('정찰',_sign(s.scouting??0))}</div><div class="mon-lines">`;
    h+=_line('모집 DC',s.recruitmentDC||'')+_line('소비',s.consumption||'')+_line('패주 한계',a.hp?.routThreshold?`HP ${a.hp.routThreshold}`:'');
    const wp=(l,x)=>x&&x.name?_line(l,_esc(x.name)+(x.potency?` (+${x.potency})`:'')):'';
    h+=wp('근접 무기',w.melee)+wp('원거리 무기',w.ranged)+(w.ranged?.name&&s.resources?.ammunition?.max?_line('탄약',`${s.resources.ammunition.max}회`):'')+`</div>`;
    const f=_items(c,'campaignFeature').map(i=>({id:i._id,slug:i.slug,name:{ko:_koItem(e,i)?.name||i.name,en:i.name},actionType:'passive',actions:null,traits:[],desc:{ko:_koItem(e,i)?.description||''}}));
    return h+_abilSec({abilitiesList:v.abilitiesList.concat(f)},'전술과 능력')+_desc(e,true);
  }
  const BIO_KO={appearance:'외모',backstory:'배경 이야기',attitude:'태도',beliefs:'신념',likes:'좋아하는 것',dislikes:'싫어하는 것',catchphrases:'말버릇',birthPlace:'출생지',campaignNotes:'캠페인 메모',allies:'동료',enemies:'적',organizations:'조직'};
  const RANK_KO=['미숙련','숙련','전문가','달인','전설'];
  function _character(c,v,e){
    const s=c.system, it=c.items||[], nm=i=>_koItem(e,i)?.name||i.name, pick=t=>it.filter(i=>i.type===t).map(nm).map(_esc).join(', ');
    let h=_traitRow({...v,traits:{...v.traits,sizeKo:''}})+`<div class="mon-lines">`;
    h+=_line('혈통',[pick('ancestry'),pick('heritage')].filter(Boolean).join(' / '))+_line('배경',pick('background'))+_line('클래스',pick('class'))+_line('신격',pick('deity'));
    h+=_line('주인',c.type==='familiar'&&e.creature?_esc(e.creature):'')+_line('성별/대명사',_esc(e.gender||''))+_line('나이',_esc(e.age||''));
    if(s.attributes?.hp?.value&&c.type!=='familiar') h+=_line('HP',s.attributes.hp.value);
    const ab=s.boosts||{}, bk=Object.keys(ab).filter(k=>ab[k]?.length);
    h+=_line('능력치 증강',bk.map(k=>`${k}레벨 ${ab[k].map(x=>ABIL_KO[x]).join(', ')}`).join('; '));
    h+=_line('기술',Object.entries(s.skills||{}).map(([k,x])=>`${_esc(_g('skill',k))} ${RANK_KO[x.rank]||''}`).concat(it.filter(i=>i.type==='lore').map(i=>`${_esc(nm(i))} ${RANK_KO[i.system?.proficient?.value]||''}`)).join(', '));
    h+=_line('언어',(s.languages||[]).map(x=>_esc(_g('language',x))).join(', '));
    h+=_line('계율',(e.edicts||[]).map(_esc).join(', '))+_line('금기',(e.anathema||[]).map(_esc).join(', '))+`</div>`;
    const list=(t,ty)=>{ const x=it.filter(i=>i.type===ty).map(nm); return x.length?`<div class="mon-sec"><div class="mon-sec-hd">${t}</div><div class="mon-line mon-gear">${x.map(_esc).join(', ')}</div></div>`:''; };
    h+=list('재주와 클래스 특성','feat')+_abilSec({...v,abilitiesList:v.abilitiesList})+_castSec(c,v)+_gearSec(c);
    for(const [k,t] of e.bio||[]) h+=_block(BIO_KO[k]||k,/</.test(t)?t:_esc(t));
    return h;
  }
  const _RENDER={hazard:_hazard,vehicle:_vehicle,army:_army,character:_character,familiar:_character};
  function renderStatBlock(id,opts){
    const c = getCreature(id); if(!c) return '<div class="mon-empty">크리처를 찾을 수 없습니다.</div>';
    const e=_koOf(c)||{}, v=view(id);
    v.lores=lores(c);
    if(!c.type||c.type==='npc'){ v.adj=opts&&opts.adjust!==undefined?opts.adjust:(c.system.attributes?.adjustment||null); _adjust(v,v.adj); }
    return `<div class="mon">${_head(c,v,opts&&opts.name)}<div class="mon-body">${(_RENDER[c.type]||_npc)(c,v,e)}</div></div>`;
  }

  // ─── 특성 칩 클릭 → 설명 팝오버 (이벤트 위임 → 재렌더 안전) ──
  function bindInfo(rootEl) {
    if (!rootEl || rootEl._mdbBound) return;          // 같은 컨테이너 중복 바인드 방지
    rootEl._mdbBound = true;
    rootEl.addEventListener('click', function (ev) {
      // <summary> 내부면 아코디언 토글 차단
      const tr = ev.target.closest && ev.target.closest('.mon-trait.info');
      if (!tr || !rootEl.contains(tr)) return;
      ev.preventDefault(); ev.stopPropagation();
      _showTraitPopover(tr);
    });
  }

  // ─── 특성 설명 팝오버 (호스트 독립, body 부착 싱글톤) ──────────────
  let _traitPop = null, _traitPopFor = null, _traitPopOff = null;
  function _closeTraitPop() {
    if (_traitPopOff) { _traitPopOff(); _traitPopOff = null; }
    if (_traitPop) { _traitPop.remove(); _traitPop = null; _traitPopFor = null; }
  }
  function _showTraitPopover(chipEl) {
    if (typeof document === 'undefined') return;
    if (_traitPop && _traitPopFor === chipEl) { _closeTraitPop(); return; } // 같은 칩 재클릭 = 닫기(토글)
    _closeTraitPop();
    const slug = chipEl.getAttribute('data-trait');
    const ko = _g('trait', slug);
    const desc = resolveFoundryRefs(_traitDescOf(slug) || '');
    const pop = document.createElement('div');
    pop.className = 'mon-trait-pop';
    pop.innerHTML = `<div class="mon-trait-pop-hd">${_esc(ko)}</div><div class="mon-trait-pop-bd">${desc || '설명이 없습니다.'}</div>`;
    document.body.appendChild(pop);
    _traitPop = pop; _traitPopFor = chipEl;
    // 위치: 칩 아래(공간 부족 시 위), 가로는 뷰포트 내 클램프
    const r = chipEl.getBoundingClientRect();
    const sx = window.scrollX || window.pageXOffset || 0;
    const sy = window.scrollY || window.pageYOffset || 0;
    const pw = pop.offsetWidth, ph = pop.offsetHeight, vw = window.innerWidth;
    let left = r.left + sx;
    if (left + pw > sx + vw - 8) left = sx + vw - pw - 8;
    if (left < sx + 8) left = sx + 8;
    let top = r.bottom + sy + 6;
    if (r.bottom + ph + 6 > window.innerHeight && r.top - ph - 6 > 0) top = r.top + sy - ph - 6; // 위로 뒤집기
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    // 바깥 클릭/ESC/스크롤 시 닫기 (캡처 단계). _traitPopOff로 일괄 해제 → 누수 없음.
    const onDoc = (e) => { if (_traitPop && !_traitPop.contains(e.target) && e.target !== chipEl) _closeTraitPop(); };
    const onKey = (e) => { if (e.key === 'Escape') _closeTraitPop(); };
    _traitPopOff = () => {
      document.removeEventListener('mousedown', onDoc, true);
      document.removeEventListener('touchstart', onDoc, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', _closeTraitPop, true);
    };
    setTimeout(() => {
      if (!_traitPop) return;                       // 그 사이 닫혔으면 등록 생략
      document.addEventListener('mousedown', onDoc, true);
      document.addEventListener('touchstart', onDoc, true);
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('scroll', _closeTraitPop, true);
    }, 0);
  }

  // ─── 스탯블록 스타일 (호스트 독립 — FVTT 양피지 카드, 어느 페이지에 박아도 동일) ──────
  const STYLES = `
@font-face{font-family:"Pathfinder2eActions";src:url("fonts/pathfinder-2e-actions.woff2") format("woff2");font-display:swap;}
@font-face{font-family:"EczarMon";font-weight:700;font-display:swap;src:url("fonts/eczar-v16-latin-ext_latin-700.woff2") format("woff2");}
.mon{
  --m-bg:#f8efd9;--m-bg2:#f1e4c8;--m-bg3:#ebdaba;--m-bg4:#e6d2a9;
  --m-text:#2b2117;--m-text2:#574021;--m-border:#b49560;--m-border2:#b49560;--m-fine:rgba(115,78,31,.28);
  --m-accent:#681917;--m-accent2:#8f2b2b;--m-gold:#8a6a1f;--m-gilt:#e4c482;
  --m-leather:#511010 url("data/fvtt-assets/sheet/red_bg.webp") repeat;
  --m-font:'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif;
  --m-title:"EczarMon",Eczar,'AppleMyungjo','Batang',serif;
  font-family:var(--m-font);
  font-size:13px;line-height:1.55;color:var(--m-text);
  background:linear-gradient(105deg,#faf2de,#f1e4c8);
  border:1px solid var(--m-border);border-radius:2px;overflow:hidden;
  box-shadow:inset 0 0 0 1px #fff8e8aa,0 1px 1px #5b36121c;
}
.mon :is(.mon-stat,.mon-abil):first-child{border-left:0;}
.mon-head{display:flex;align-items:center;gap:10px;padding:9px 12px;background:var(--m-leather);border-bottom:3px double #c39b55;color:#ffefc8;}
.mon-portrait{width:52px;height:52px;border-radius:2px;object-fit:cover;flex:0 0 auto;border:1px solid var(--m-gilt);background:#2b1a1a;}
.mon-portrait-ph{display:flex;align-items:center;justify-content:center;font-size:26px;}
.mon-titles{min-width:0;flex:1;}
.mon-name{font:600 20px/1.2 var(--m-title);color:#ffefc8;}
.mon-en{font-size:11px;color:#e3c89a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.mon-lv{display:flex;flex-direction:column;align-items:center;border-left:1px solid #c39b5580;padding:2px 4px 2px 14px;flex:0 0 auto;}
.mon-lv span{font-size:10px;color:#e3c89a;}
.mon-lv b{font:700 22px/1 "EczarMon",Eczar,serif;color:#ffefc8;}
.mon-body{padding:12px 14px;}
.mon-traits{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:11px;}
.mon-trait{font-size:11px;color:#4a2b15;background:#ddc798;border-left:2px solid #976937;padding:2px 6px;}
.mon-trait.sm{font-size:10px;padding:1px 5px;}
.mon-trait.rar-uncommon{border-left-color:#c2691c;color:#8a4508;}
.mon-trait.rar-rare{border-left-color:#1f4d7a;color:#1f4d7a;}
.mon-trait.rar-unique{border-left-color:#5b2d7a;color:#5b2d7a;}
.mon-trait.info{cursor:help;}
.mon-trait.info:hover{background:#ead7ae;}
.mon-trait-pop{position:absolute;z-index:99999;max-width:300px;font-family:'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif;background:linear-gradient(105deg,#faf2de,#f1e4c8);color:#2b2117;border:1px solid #b49560;border-radius:3px;box-shadow:0 9px 34px #23150666;overflow:hidden;animation:monTraitPop .1s ease-out;}
@keyframes monTraitPop{from{opacity:0;transform:translateY(-3px);}to{opacity:1;transform:none;}}
.mon-trait-pop-hd{font-size:13px;font-weight:700;color:#ffefc8;background:#511010 url("data/fvtt-assets/sheet/red_bg.webp") repeat;padding:6px 11px;border-bottom:3px double #c39b55;}
.mon-trait-pop-bd{font-size:12px;line-height:1.55;padding:8px 11px;}
.mon-def{display:flex;margin-bottom:6px;}
.mon-stat{flex:1 1 0;min-width:0;text-align:center;border-left:1px solid var(--m-fine);padding:2px 4px;}
.mon-stat-lbl{font-size:11px;color:var(--m-text2);}
.mon-stat-val{font:700 19px/1.25 "EczarMon",Eczar,serif;color:var(--m-accent);}
.mon-ac .mon-stat-val,.mon-hp .mon-stat-val{color:var(--m-text);}
.mon-abils{display:flex;margin-bottom:11px;padding:6px 0;border-top:1px solid var(--m-fine);border-bottom:1px solid var(--m-fine);}
.mon-abil{flex:1 1 0;min-width:0;text-align:center;border-left:1px solid var(--m-fine);padding:0 2px;}
.mon-abil-k{font-size:11px;color:var(--m-text2);}
.mon-abil-v{font:700 16px/1.25 "EczarMon",Eczar,serif;color:var(--m-text);}
.mon-lines{margin-bottom:10px;}
.mon-line{margin:3px 0;font-size:12.5px;}
.mon-line b{color:var(--m-accent);font-weight:700;}
.mon-skills{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;}
.mon-skill{font-size:12px;background:#eee0bd;border:1px solid #c3a574;border-radius:1px;padding:2px 8px;}
.mon-skill b{color:var(--m-accent);}
.mon-skill small,.mon-ab-name small{font-size:11px;font-weight:400;color:var(--m-text2);}
.mon-strike-atk small{font-size:12px;font-weight:600;color:var(--m-text2);}
.mon-blurb{color:var(--m-text2);}
.mon-gear{padding:5px 8px;line-height:1.7;}
.mon-rule{margin:9px 0;font-size:13px;line-height:1.65;}
.mon-rule>b{color:var(--m-accent);}
.mon-rule p{margin:3px 0 6px;}
.mon-desc{margin-top:13px;border-top:1px solid var(--m-fine);}
.mon-spell-rankhd{font-size:11px;font-weight:800;color:var(--m-accent);margin:9px 0 4px;letter-spacing:.3px;}
.mon-spell-meta{font-size:11.5px;color:var(--m-text2);margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid var(--m-border);line-height:1.7;}
.mon-spell-meta b{color:var(--m-text);font-weight:700;}
.mon-spell-meta .action-glyph{font-family:"Pathfinder2eActions",serif;color:var(--m-accent);}
.mon-sp-glyph{width:18px;height:18px;font-size:12px;}
.mon-sec{margin-top:13px;}
.mon-sec-hd{font:700 15px/1.3 var(--m-title);color:var(--m-accent);border-bottom:1px solid var(--m-border);padding-bottom:3px;display:flex;align-items:center;gap:7px;flex-wrap:wrap;}
.mon-sc-dc{font-size:11px;font-weight:600;color:var(--m-text2);background:#eee0bd;border:1px solid #c3a574;border-radius:1px;padding:1px 6px;font-family:var(--m-font);letter-spacing:0;}
.mon-strike{border-bottom:1px solid var(--m-fine);padding:3px 0 5px;}
.mon-ico{width:26px;height:26px;flex:0 0 auto;border-radius:2px;object-fit:cover;background:#f3e7cd;border:1px solid var(--m-border);}
.mon-ico-sm{width:18px;height:18px;vertical-align:middle;margin-right:4px;}
.mon-ico-glyph{display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#f3e7cd,#e4d6b5);color:var(--m-accent);font-size:14px;line-height:1;}
.mon-spell{display:inline-flex;align-items:center;background:#eee0bd;border:1px solid #c3a574;border-radius:1px;padding:2px 8px 2px 3px;margin:2px 4px 2px 0;}
.mon-strike-hd{display:flex;align-items:center;gap:8px;padding:4px 8px;}
.mon-strike-type{font-size:10px;font-weight:700;color:#ffe9bc;background:var(--m-accent);border-radius:1px;padding:2px 6px;flex:0 0 auto;}
.mon-strike-name{font-size:14px;font-weight:600;color:var(--m-text);flex:1;min-width:0;}
.mon-strike-atk{font:700 17px/1.2 "EczarMon",Eczar,serif;color:var(--m-accent);flex:0 0 auto;}
.mon-strike-bd{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:2px 8px 4px;}
.mon-strike-dmg{font-size:13px;font-weight:700;color:var(--m-text);}
.mon-strike-rng{font-size:11px;color:var(--m-text2);}
.mon-strike-tr{display:flex;flex-wrap:wrap;gap:3px;align-items:center;padding:0 8px 3px;}
.mon-plus{font-size:11px;color:var(--m-accent2);font-weight:600;}
.mon-spell-row{display:flex;gap:8px;margin:4px 0;font-size:12.5px;}
.mon-spell-rank{flex:0 0 52px;font-weight:700;color:var(--m-accent);}
.mon-spell-list{flex:1;min-width:0;}
.mon-ab{border-bottom:1px solid var(--m-fine);}
.mon-ab-hd{display:flex;align-items:center;gap:6px;padding:7px 8px;cursor:pointer;list-style:none;}
.mon-ab-hd::-webkit-details-marker{display:none;}
.mon-ab.no-desc .mon-ab-hd{cursor:default;}
.mon-ab-name{font-weight:600;font-size:14px;color:var(--m-text);}
.mon-ab-caret{margin-left:auto;color:var(--m-text2);font-size:10px;transition:transform .15s;}
details.mon-ab[open] .mon-ab-caret{transform:rotate(180deg);}
details.mon-ab[open] .mon-ab-hd{background:#eddbb5;box-shadow:inset 3px 0 var(--m-accent);}
.mon-ab-bd{padding:8px 11px;font-size:13px;line-height:1.65;background:#fbf0d6;}
.action-glyph{font-family:"Pathfinder2eActions",sans-serif;font-weight:normal;font-style:normal;color:var(--m-accent);font-size:15px;flex:0 0 auto;}
.mon .ref-dmg{color:var(--m-accent);font-weight:600;}
.mon .ref-check{color:#1f4d7a;font-weight:600;}
.mon .ref-area{color:#5b2d7a;font-weight:600;}
.mon .ref-link{color:var(--m-gold);font-weight:600;}
.mon .ref-roll{color:var(--m-accent);font-weight:600;}
.mon-empty{padding:30px;text-align:center;color:#574021;font-family:-apple-system,sans-serif;}`;
  function injectStyles(doc) {
    doc = doc || (typeof document !== 'undefined' ? document : null);
    if (!doc || doc.getElementById('monsterdb-styles')) return;
    const s = doc.createElement('style'); s.id = 'monsterdb-styles'; s.textContent = STYLES;
    (doc.head || doc.documentElement).appendChild(s);
  }

  const API = { load, loadMore, ensure, getCreature, all, search, view,
    name, level, traits, abilities, ac, hp, perception, saves, speeds, skills,
    strikes, abilitiesList, spellcasting, gear, lores, resolveFoundryRefs, renderStatBlock,
    bindInfo, injectStyles, STYLES, creatureIcon, itemIcon };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.MonsterDB = API;
})(typeof window !== 'undefined' ? window : globalThis);
