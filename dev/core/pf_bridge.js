/* core/pf_bridge.js — 화면과 계산 코어 사이의 다리 (재설계 5단계).
 *
 * 하는 일
 *   1) 지금 화면 상태(collectData) → 캐릭터 문서(PFDoc.fromLegacy) → 시트(PFCore.derive)
 *   2) 시트의 수치·등급을 화면이 읽는 자리에 넣는다. 화면 쪽 계산 함수는 여기서 값을 받아 그리기만 한다.
 *
 * 등급 칸(숨은 select)에 대해
 *   옛 빌더 코드는 등급 칸을 작업 공간으로 쓴다(훈련을 더했다가 되돌리는 식). 코어가 낸 등급을 그 칸에 그대로 덮으면
 *   옛 코드의 되돌리기가 어긋난다. 그래서 다시 계산을 시작할 때 옛 코드가 남겨 둔 값으로 돌려놓고(begin),
 *   옛 코드가 끝난 뒤 코어 등급을 덮는다(paintRanks). 빌더가 코어를 직접 읽게 되면 이 부분은 없어진다.
 *
 * 끄기: 주소에 ?core=0 (옛 계산으로 표시). 비교: 콘솔에서 PFBridge.diff()
 */
(function (root) {
  'use strict';
  const SAVE_KEY = { fort: 'fortitude', ref: 'reflex', will: 'will' };
  const SKILL_IDS = ['acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation', 'medicine', 'nature', 'occultism', 'performance', 'religion', 'society', 'stealth', 'survival', 'thievery'];
  const WEAPON_CATS = ['simple', 'martial', 'advanced', 'unarmed'], ARMOR_CATS = ['unarmored', 'light', 'medium', 'heavy'];
  let enabled = !/[?&]core=0(&|$)/.test((root.location && root.location.search) || '');
  let sheet = null, doc = null, key = null, lastErr = null, inPass = false, busy = false;
  const painted = {}, legacyVal = {};
  const VER = (function () { try { const m = /[?&]v=([^&]+)/.exec(document.currentScript.src); return m ? m[1] : ''; } catch (e) { return ''; } })();
  let labelsAsked = false;
  // 선택 문구·선택지 이름의 한글 표. 한 번만 받아 코어에 넘기고, 받은 뒤 다시 그린다.
  function loadLabels() {
    if (labelsAsked || typeof fetch !== 'function') return; labelsAsked = true;
    fetch('data/derived/rule_labels.json' + (VER ? '?v=' + VER : '')).then(r => r.ok ? r.json() : null).then(j => {
      if (!j || !j.labels) return; PFCore.setLabels(j.labels); key = null;
      try { if (sheet && typeof recalcAll === 'function') recalcAll(); } catch (e) {}
    }).catch(() => {});
  }
  const $ = id => document.getElementById(id);

  function ready() {
    if (!enabled || busy) return false;
    if (typeof PFCore === 'undefined' || typeof PFDoc === 'undefined' || typeof PF2eData === 'undefined') return false;
    try { if (typeof catalogsReady === 'function' && !catalogsReady()) return false; } catch (e) { return false; }
    return typeof collectData === 'function' && typeof state !== 'undefined';
  }

  // 화면 상태로 문서를 만들고, 달라졌으면 다시 계산한다.
  function refresh() {
    if (!ready()) { if (!enabled) sheet = null; return sheet; }
    loadLabels();
    busy = true;
    try {
      const d = PFDoc.fromLegacy(collectData());
      const k = JSON.stringify(d);
      if (k !== key || !sheet) { sheet = PFCore.derive(d); doc = d; key = k; root.PFSheet = sheet; }
      lastErr = null;
    } catch (e) {
      const m = String(e && e.stack || e); if (m !== lastErr) console.error('[PFBridge] 계산 실패 — 옛 계산으로 표시합니다', e); lastErr = m; sheet = null; key = null;
    } finally { busy = false; }
    return sheet;
  }
  // 지금 시트. 다시 계산(recalcAll) 도중에는 처음 낸 것을 그대로 쓰고, 그 밖에서는 화면 상태가 바뀌었는지 매번 확인한다.
  function current() { if (!enabled) return null; if (inPass && sheet) return sheet; if (busy) return sheet; return refresh(); }

  // ── 등급 칸
  function rankIds() {
    const ids = ['prof-fort', 'prof-ref', 'prof-will', 'prof-perc', 'prof-classdc', 'prof-spatk'];
    for (const c of WEAPON_CATS) ids.push('prof-weapon-' + c);
    for (const c of ARMOR_CATS) ids.push('prof-armor-' + c);
    for (const s of SKILL_IDS) ids.push('sk-prof-' + s);
    return ids;
  }
  function coreRank(id, S) {
    const P = S.proficiencies;
    if (id.startsWith('sk-prof-')) { const sk = S.skills[id.slice(8)]; return sk ? sk.rank : null; }
    if (id.startsWith('prof-weapon-')) { const p = P.attacks[id.slice(12)]; return p ? p.rank || 0 : null; }
    if (id.startsWith('prof-armor-')) { const p = P.defenses[id.slice(11)]; return p ? p.rank || 0 : null; }
    if (id === 'prof-perc') return S.perception.rank;
    if (id === 'prof-classdc') return S.classDC ? S.classDC.rank : null;
    if (id === 'prof-spatk') return Math.max(P.spellcasting ? P.spellcasting.rank || 0 : 0, ...(S.casting || []).map(c => c.rank || 0));   // 헌신·집중 주문으로 얻은 숙련 포함
    const sv = SAVE_KEY[id.slice(5)]; return sv ? S.saves[sv].rank : null;
  }
  // 등급 칸에 값이 쓰이는 것을 지켜본다. 옛 코드가 쓴 값은 "옛 코드의 값"으로 적고, 코어가 덮은 표시는 지운다.
  // (옛 코드가 코어와 같은 값을 써도 구분할 수 있어야 한다 — 값 비교만으로는 누가 썼는지 알 수 없다)
  let painting = false;
  const VAL = (typeof HTMLSelectElement !== 'undefined') ? Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value') : null;
  function watch(el, id) {
    if (!VAL || el.__pfWatched) return; el.__pfWatched = true;
    Object.defineProperty(el, 'value', { configurable: true,
      get() { return VAL.get.call(el); },
      set(v) { VAL.set.call(el, v); if (!painting) { legacyVal[id] = VAL.get.call(el); delete painted[id]; } } });
  }
  // 다시 계산을 시작할 때: 코어가 덮었던 칸을 옛 코드의 값으로 돌려놓는다. 그 사이 옛 코드가 새로 쓴 칸은 그 값 그대로다.
  function begin() {
    for (const id of rankIds()) { const el = $(id); if (el) watch(el, id); }
    painting = true;
    try { for (const id in painted) { const el = $(id); if (el && legacyVal[id] != null) el.value = legacyVal[id]; delete painted[id]; } } finally { painting = false; }
    inPass = false;
  }
  function paintRanks() {
    const S = refresh(); inPass = !!S; if (!S) return;
    painting = true;
    try {
      for (const id of rankIds()) {
        const el = $(id); if (!el) continue; const r = coreRank(id, S); if (r == null) continue;
        watch(el, id);
        if (painted[id] == null) legacyVal[id] = el.value;
        const v = String(r * 2); el.value = v; painted[id] = v;
      }
    } finally { painting = false; }
  }
  function end() { inPass = false; }
  // 저장할 때 쓰는 등급 값: 코어가 덮은 칸이면 옛 코드의 값을 돌려준다 (저장본의 뜻이 바뀌지 않게).
  function savedRank(id) { const el = $(id); if (!el) return undefined; return (painted[id] != null && legacyVal[id] != null) ? legacyVal[id] : el.value; }

  // ── 값 찾기
  function stat(kind, id) {
    const S = current(); if (!S) return null;
    if (kind === 'skill') return S.skills[id] || S.lores.find(l => l.slug === id) || null;
    if (kind === 'save') return S.saves[SAVE_KEY[id] || id] || null;
    if (kind === 'perc' || kind === 'perception') return S.perception;
    if (kind === 'init' || kind === 'initiative') return S.initiative || S.perception;
    if (kind === 'ac') return S.ac;
    if (kind === 'classdc') return S.classDC;
    if (kind === 'hp') return S.hp;
    if (kind === 'speed') return S.speeds[id || 'land'] || null;
    if (kind === 'spell') return (id === 'focus' ? S.casting.find(c => c.source === 'focus') : S.casting.find(c => c.source !== 'focus')) || S.casting[0] || null;
    return null;
  }
  // 무기 카드 → 코어의 타격. 장비 탭 항목과 이어진 카드만 찾는다(손으로 만든 무기는 옛 계산).
  function strikeFor(w) {
    const S = current(); if (!S || !w) return null;
    if (w._coreStrike) return S.strikes.find(s => s.inv == null && s.slug === w._coreStrike) || null;   // 주먹·발톱처럼 소지품이 아닌 공격
    if (w._fromEquip != null) return S.strikes.find(s => s.inv === w._fromEquip) || null;
    return null;
  }

  // 소지품이 아닌 공격(주먹, 규칙이 준 발톱·턱 등) — 무기 탭이 카드로 그린다
  function naturalStrikes() { const S = current(); return S ? S.strikes.filter(s => s.inv == null) : []; }

  // ── 옛 계산과 나란히 비교 (개발용). 화면 값을 건드리지 않는다.
  function diff() {
    const S = refresh(); if (!S) return null; const out = [];
    const was = enabled; enabled = false; sheet = null;
    try {
      const L = (typeof getLevel === 'function') ? getLevel() : 1;
      const lg = id => parseInt((legacyVal[id] != null && painted[id] != null) ? legacyVal[id] : (($(id) || {}).value || 0), 10) || 0;
      const push = (k, a, b) => { if (a !== b) out.push({ key: k, legacy: a, core: b }); };
      for (const a of ['str', 'dex', 'con', 'int', 'wis', 'cha']) push('ability.' + a, calcMod(a).mod, S.abilities[a].mod);
      for (const id of rankIds()) { const r = coreRank(id, S); if (r != null) push('rank.' + id.replace(/^(sk-)?prof-/, ''), lg(id) / 2, r); }
      for (const k of SKILL_IDS) { const sk = (typeof SKILLS !== 'undefined') && SKILLS.find(x => x.id === k); if (sk) push('skill.' + k, getMod(sk.attr) + rankBonus(lg('sk-prof-' + k), L), S.skills[k].value); }
    } finally { enabled = was; key = null; refresh(); }
    return out;
  }

  // 매일 고르는 임시 숙련 가운데 옛 휴식 창이 이미 다루는 것: 같은 칸(state.tempSkill…)에 적어 두 곳이 어긋나지 않게 한다.
  const LEGACY_DAILY = { 'ancestral-longevity': 'tempSkillTrained', 'expert-longevity': 'tempSkillExpert' };
  const legacyDaily = option => LEGACY_DAILY[option] || null;

  root.PFBridge = {
    legacyDaily,
    refresh, current, begin, paintRanks, end, savedRank, stat, strikeFor, naturalStrikes, diff, coreRank,
    get enabled() { return enabled; }, set enabled(v) { enabled = !!v; if (!enabled) { begin(); sheet = null; key = null; } },
    get sheet() { return sheet; }, get doc() { return doc; }, get error() { return lastErr; },
  };
})(typeof window !== 'undefined' ? window : this);
