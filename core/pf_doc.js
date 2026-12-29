/* core/pf_doc.js — 캐릭터 문서(스키마 2)와 옛 저장 형식에서의 변환.
 *
 * 문서에는 "고른 것"만 담는다. 수치는 담지 않는다 — 수치는 전부 core/pf_core.js 의 derive(doc)가 낸다.
 * 화면(DOM)·전역 state를 모른다. 브라우저와 Node 양쪽에서 같은 파일을 쓴다.
 *
 * 문서 모양:
 *   { schema: 2,
 *     meta:  { name },
 *     build: { level, ancestry, heritage, background, class, subclass, deity,        ← 전부 slug
 *              boosts: { ancestry:[자유 선택], ancestryAlt:bool, background:[..], class:'wis', levels:{1:[..],5:[..]} },
 *              skills: { training:[..], increases:{3:'athletics'} },
 *              feats:  [{ slot:'class-2', level:2, slug, choices:{flag:값} }],
 *              choices:{ <아이템 slug>: { <flag>: 값 } },   ← 클래스 특성·유산 등 슬롯 밖 항목의 선택
 *              answers:{ <flag>: 값 },                      ← 어느 항목인지 몰라도 되는 선택(성별화·신성한 샘 등)
 *              lores:  [{ name, rank }],                    ← 손으로 넣은 지식
 *              languages: [..], casting:{ tradition, type } },
 *     inventory: { items:[{ slug, type, qty, carry:'worn'|'held'|'stowed'|'dropped', hands, invested,
 *                           runes:{ potency, striking, resilient, property:[] } }], money:{pp,gp,sp,cp} },
 *     play:  { hp:{cur,temp}, conditions:{slug:값}, toggles:{option:true|'하위값'}, shieldRaised },
 *     manual:{ } }
 */
(function (root) {
  'use strict';
  const isNode = typeof window === 'undefined';
  const PF = root.PF2eData || (isNode ? require('../cs_pf2e.js') : null);
  const SCHEMA = 2;
  const int = v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };

  // "한글 이름 (English Name)" → English Name. 영어 이름 안의 괄호("Deity (Cleric)")도 살린다.
  function enOf(name) {
    const s = String(name || '').trim();
    if (!s.endsWith(')')) return '';
    let depth = 0;
    for (let i = s.length - 1; i >= 0; i--) {
      if (s[i] === ')') depth++;
      else if (s[i] === '(') { depth--; if (depth === 0) return s.slice(i + 1, -1).trim(); }
    }
    return '';
  }

  // 영어 이름 → 재주 문서. 같은 이름이 여럿이면 고를 수 있는 재주를 클래스 특성보다 앞세운다.
  let _featByEn = null;
  function featByEn(en) {
    if (!en) return null;
    if (!_featByEn) {
      _featByEn = new Map();
      for (const d of PF.all('feats')) {
        const k = String(d.name_en || d.name).toLowerCase(); const cur = _featByEn.get(k);
        if (!cur || (cur.system.category === 'classfeature' && d.system.category !== 'classfeature')) _featByEn.set(k, d);
      }
    }
    return _featByEn.get(String(en).toLowerCase()) || PF.all('feats').find(d => (d.old_en || []).some(o => o.toLowerCase() === String(en).toLowerCase())) || null;
  }
  function featSlug(name, id) {
    const byEn = featByEn(enOf(name));
    if (byEn) return byEn.system.slug;
    if (id && PF.ref('feats', id)) return id;
    const byName = featByEn(name);
    return byName ? byName.system.slug : (id || null);
  }

  // 옛 서브클래스 id(예: doctrine-cloistered) → 원본 slug(cloistered-cleric).
  function subclassSlug(legacyId, classSlug) {
    if (!legacyId) return null;
    if (PF.ref('feats', legacyId) && PF.ref('feats', legacyId).system.category === 'classfeature') return legacyId;
    let row = null;
    try { const SC = (typeof SUBCLASS_DB !== 'undefined' && SUBCLASS_DB.length ? SUBCLASS_DB : null) || root.SUBCLASS_DB || (isNode ? (require('../data/derived/subclasses.json').rows || require('../data/derived/subclasses.json')) : null); row = (SC || []).find(r => r.id === legacyId); } catch (e) {}
    const en = row && row.name_en; if (!en) return null;
    const cls = PF.get('classes', classSlug); const clsEn = cls ? (cls.name_en || cls.name) : '';
    for (const t of [en, en + ' Order', en + ' Muse', en + ' Racket', en + ' Instinct', en + ' Mystery', en + ' Patron', clsEn + ' ' + en, en + ' ' + clsEn]) {
      const f = featByEn(t); if (f && f.system.category === 'classfeature') return f.system.slug;
    }
    const f = featByEn(en); return f ? f.system.slug : null;
  }

  // 상태 이상: 한글 이름·영어 이름·slug → slug
  let _cond = null;
  function condMap() {
    if (_cond && Object.keys(_cond).length) return _cond;
    let rows = root.CONDITIONS_DATA;
    if ((!rows || !rows.length) && isNode) { try { const j = require('../data/derived/conditions.json'); rows = j.rows || j; } catch (e) {} }
    const m = {}; for (const c of (rows || [])) { m[c.id] = c.id; if (c.name) m[c.name] = c.id; if (c.en) m[c.en] = c.id; }
    if (rows && rows.length) _cond = m; return m;
  }

  const SLOT = { ancestryFeat: 'ancestry', classFeat: 'class', skillFeat: 'skill', generalFeat: 'general', archetypeFeat: 'archetype', bgSkillFeat: 'background' };

  function empty() {
    return { schema: SCHEMA, meta: { name: '' },
      build: { level: 1, ancestry: null, heritage: null, background: null, class: null, subclass: null, deity: null,
        boosts: { ancestry: [], ancestryAlt: false, background: [], class: null, levels: {} },
        skills: { training: [], increases: {} }, feats: [], choices: {}, answers: {}, lores: [], languages: [], casting: null },
      inventory: { items: [], money: { pp: 0, gp: 0, sp: 0, cp: 0 } },
      play: { hp: { cur: null, temp: 0 }, conditions: {}, toggles: {}, shieldRaised: false },
      manual: {} };
  }

  // 옛 저장 형식(collectData 결과) → 문서. 옛 저장본을 열 때와, 지금 화면 상태를 코어에 넘길 때 같은 함수를 쓴다.
  function fromLegacy(save) {
    const d = empty(); const s = save || {}; const B = d.build; const warn = [];
    d.meta.name = (s.fields && s.fields.name) || '';
    B.level = Math.max(1, Math.min(20, int(s.fields && s.fields.level) || 1));
    B.ancestry = s.selectedAncestry || null; B.heritage = s.selectedHeritage || null;
    B.background = s.selectedBackground || null; B.class = s.selectedClass || null;
    B.subclass = subclassSlug(s.selectedSubclass, B.class);
    if (s.selectedSubclass && !B.subclass) warn.push('서브클래스를 원본에서 찾지 못함: ' + s.selectedSubclass);
    B.deity = s.deity || null;

    const b = s.boosts || {};
    const anc = B.ancestry && PF.get('ancestries', B.ancestry);
    const fixedN = anc ? Object.values(anc.system.boosts || {}).filter(x => x.value && x.value.length === 1).length : 0;
    B.boosts.ancestry = (b.ancFree || []).filter(Boolean);
    B.boosts.ancestryAlt = !!(anc && fixedN > 0 && !(b.ancFixed || []).length && B.boosts.ancestry.length >= 2);
    B.boosts.background = (b.bg || []).filter(Boolean);
    B.boosts.class = b.cls || null;
    for (const L of [1, 5, 10, 15, 20]) { const a = (b['lv' + L] || []).filter(Boolean); if (a.length) B.boosts.levels[L] = a; }

    const g = s.growth || {};
    const featRec = {}; // slug → 옛 재주 기록(선택값 찾기용)
    for (const t in (s.feats || {})) for (const f of (s.feats[t] || [])) { const sl = featSlug(f.name, f.id); if (sl && !featRec[sl + '@' + (f.level || 0)]) featRec[sl + '@' + (f.level || 0)] = f; }
    for (const L of Object.keys(g).map(Number).sort((a, c) => a - c)) {
      const row = g[L] || {};
      if (Array.isArray(row.skillTraining)) for (const k of row.skillTraining) if (k) B.skills.training.push(k);
      if (row.skillIncrease) B.skills.increases[L] = row.skillIncrease;
      for (const key in SLOT) {
        if (!row[key]) continue;
        const slug = featSlug(row[key], null);
        if (!slug) { warn.push('재주를 원본에서 찾지 못함: ' + row[key]); continue; }
        if (key === 'bgSkillFeat') continue;   // 배경이 주는 재주는 배경에서 따라온다
        const rec = featRec[slug + '@' + L] || {};
        const feat = { slot: SLOT[key] + '-' + L, level: L, slug };
        if (rec.choice != null && rec.choice !== '') feat.choice = rec.choice;   // 선택 하나짜리 옛 값: 코어가 그 재주의 첫 선택에 넣는다
        B.feats.push(feat);
      }
    }
    const ic = s.initialChoices || {};
    for (const k of ((ic.class && ic.class.trainableSkills) || [])) if (k && !B.skills.training.includes(k)) B.skills.training.push(k);
    // 클래스가 묻는 택1 기술(파이터 곡예/운동)과 배경이 묻는 기술
    const csc = s.classSkillChoices;
    if (Array.isArray(csc) && csc.some(Boolean)) B.answers.classSkills = csc.slice();  // 미선택 그룹의 위치 보존
    if (ic.background && ic.background.choiceSkill) B.answers.backgroundSkill = ic.background.choiceSkill;
    if (ic.background && ic.background.choiceLore) B.answers.backgroundLore = ic.background.choiceLore;
    if (s.sanctification) B.answers.sanctification = s.sanctification;
    if (s.bloodlineExemplar) B.exemplar = String(s.bloodlineExemplar).toLowerCase();   // 소서러 혈통 표본(용 종류·원소·지니) — 서브클래스의 선택지 가운데 같은 것을 답으로 삼는다
    if (s.divineFont) B.answers.divineFont = s.divineFont;
    for (const k in (s.classFeatureChoices || {})) if (s.classFeatureChoices[k]) (B.choices[k] = B.choices[k] || {})._legacy = s.classFeatureChoices[k];
    B.lores = (s.customLores || []).filter(x => x && x.name).map(x => ({ name: x.name, rank: Math.round(int(x.rank) / 2) || 1 }));
    B.languages = (s.languages || []).slice();
    if (s.spell && s.spell.tradition) B.casting = { tradition: s.spell.tradition, type: s.spell.type || null };
    B.spells = s.spells || null;

    // 소지품: 옛 구조는 state.equip 이 원본이고 무기 탭 카드가 룬을 들고 있다
    const wByEquip = {}; (s.weapons || []).forEach(w => { if (w._fromEquip != null) wByEquip[w._fromEquip] = w; });
    (s.equip || []).forEach((e, i) => {
      const slug = e._data && e._data.id; const type = e._type || 'equipment';
      const it = { slug: slug || null, type, qty: int(e.qty) || 1 };
      if (!slug) { it.name = e.name; it.custom = true; it.bulk = parseFloat(e.bulk) || 0; }
      if (e._broken) it.broken = true;
      if (type === 'armor' && e._equipped && s.armorBulkOverride != null && s.armorBulkOverride !== '') it.bulkOverride = parseFloat(s.armorBulkOverride) || 0;
      if (type === 'armor') {
        it.carry = (e._equipped && !s.armorStowed) ? 'worn' : 'stowed';
        if (e._equipped) it.runes = { potency: int(s.armorPotency), resilient: int(s.armorResilient) };
      } else if (type === 'shield') { it.carry = (e._equipped && !s.shieldStowed) ? 'held' : 'stowed'; it.hands = 1; }
      else if (type === 'weapon') {
        const w = wByEquip[i] || {}; if (w._broken) it.broken = true;
        it.carry = w._dropped ? 'dropped' : (w._stowed ? 'stowed' : 'held'); it.hands = w._twoHand ? 2 : 1;
        it.runes = { potency: int(w._potency), striking: int(w._striking), property: (w._propertyRunes || []).slice() };
      } else { it.carry = e._holdMode === 'held' ? 'held' : (e._equipped || e._holdMode === 'worn' ? 'worn' : 'stowed'); if (e._invested) it.invested = true; }
      d.inventory.items.push(it);
    });
    // 가방 안 물건: 꺼내 들지 않은 것으로 센다. 부피를 없애 주는 가방이면 부피 0.
    (s.containers || []).forEach((cn, ci) => { for (const e of ((cn && cn.items) || [])) {
      const slug = e._data && e._data.id; const it = { slug: slug || null, type: e._type || 'equipment', qty: int(e.qty) || 1, carry: 'stowed', container: ci };
      if (!slug) { it.name = e.name; it.custom = true; it.bulk = parseFloat(e.bulk) || 0; }
      if (cn.ignoreBulk) it.noBulk = true;
      d.inventory.items.push(it);
    } });
    const c = s.currency || {}; d.inventory.money = { pp: int(c.pp), gp: int(c.gp), sp: int(c.sp), cp: int(c.cp) };

    d.play.hp = { cur: s.hp ? int(s.hp.cur) : null, temp: s.hp ? int(s.hp.temp) : 0 };
    d.play.shieldRaised = !!s.shieldRaised;
    // 상태 이상: 옛 저장은 한글 이름(또는 slug)이 키. 과적은 부피에서, 파손은 물건에서 나오므로 옮기지 않는다.
    const cmap = condMap();
    for (const k in (s.conditions || {})) {
      const v = s.conditions[k]; if (!v) continue; const slug = cmap[k]; if (!slug || slug === 'encumbered' || slug === 'broken') continue;
      const n = v === true ? true : (int(v) || true); const cur = d.play.conditions[slug];
      d.play.conditions[slug] = (typeof n === 'number' && typeof cur === 'number') ? Math.max(cur, n) : (typeof cur === 'number' ? cur : n);
    }
    // 켜고 끄는 효과. 옛 "임시 숙련"(조상의 장수)도 여기로.
    Object.assign(d.play.toggles, s.coreToggles || {});
    if (s.tempSkillTrained) d.play.toggles['ancestral-longevity'] = s.tempSkillTrained;
    if (s.tempSkillExpert) d.play.toggles['expert-longevity'] = s.tempSkillExpert;
    // 앱이 따로 묻지 않던 선택(선택 필요 칸에서 고른 값)
    for (const k in (s.coreChoices || {})) B.choices[k] = Object.assign({}, B.choices[k], s.coreChoices[k]);
    // 손으로 넣는 값: 추가 이동 속도
    const xs = s.extraSpeeds || {}; for (const k in xs) if (int(xs[k]) > 0) (d.manual.speeds = d.manual.speeds || {})[k] = int(xs[k]);
    // 기본 이동 속도를 혈통의 값과 다르게 고쳐 적었으면 그 값을 쓴다(「이동 속도 관리」 창)
    { const fs = int((s.fields || {}).speed), as = anc && anc.system ? int(anc.system.speed) : 0; if (fs > 0 && as > 0 && fs !== as) (d.manual.speeds = d.manual.speeds || {}).land = fs; }
    if (warn.length) d.warnings = warn;
    return d;
  }

  const API = { SCHEMA, empty, fromLegacy, enOf, featByEn, featSlug, subclassSlug, condMap };
  root.PFDoc = API;
  if (isNode && typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
