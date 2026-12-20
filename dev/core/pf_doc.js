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
    return _featByEn.get(String(en).toLowerCase()) || null;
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
    try { const SC = root.SUBCLASS_DB || (isNode ? (require('../data/derived/subclasses.json').rows || require('../data/derived/subclasses.json')) : null); row = (SC || []).find(r => r.id === legacyId); } catch (e) {}
    const en = row && row.name_en; if (!en) return null;
    const cls = PF.get('classes', classSlug); const clsEn = cls ? (cls.name_en || cls.name) : '';
    for (const t of [en, en + ' Order', en + ' Muse', en + ' Racket', en + ' Instinct', en + ' Mystery', en + ' Patron', clsEn + ' ' + en, en + ' ' + clsEn]) {
      const f = featByEn(t); if (f && f.system.category === 'classfeature') return f.system.slug;
    }
    const f = featByEn(en); return f ? f.system.slug : null;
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
    const csc = (s.classSkillChoices || []).filter(Boolean);
    if (csc.length) B.answers.classSkills = csc;
    if (ic.background && ic.background.choiceSkill) B.answers.backgroundSkill = ic.background.choiceSkill;
    if (ic.background && ic.background.choiceLore) B.answers.backgroundLore = ic.background.choiceLore;
    if (s.sanctification) B.answers.sanctification = s.sanctification;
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
      if (!slug) { it.name = e.name; it.custom = true; }
      if (type === 'armor') {
        it.carry = e._equipped ? 'worn' : 'stowed';
        if (e._equipped) it.runes = { potency: int(s.armorPotency), resilient: int(s.armorResilient) };
      } else if (type === 'shield') { it.carry = e._equipped ? 'held' : 'stowed'; it.hands = 1; }
      else if (type === 'weapon') {
        const w = wByEquip[i] || {};
        it.carry = w._dropped ? 'dropped' : (w._stowed ? 'stowed' : 'held'); it.hands = w._twoHand ? 2 : 1;
        it.runes = { potency: int(w._potency), striking: int(w._striking), property: (w._propertyRunes || []).slice() };
      } else { it.carry = e._holdMode === 'held' ? 'held' : (e._equipped || e._holdMode === 'worn' ? 'worn' : 'stowed'); if (e._invested) it.invested = true; }
      d.inventory.items.push(it);
    });
    const c = s.currency || {}; d.inventory.money = { pp: int(c.pp), gp: int(c.gp), sp: int(c.sp), cp: int(c.cp) };

    d.play.hp = { cur: s.hp ? int(s.hp.cur) : null, temp: s.hp ? int(s.hp.temp) : 0 };
    d.play.shieldRaised = !!s.shieldRaised;
    if (warn.length) d.warnings = warn;
    return d;
  }

  const API = { SCHEMA, empty, fromLegacy, enOf, featByEn, featSlug, subclassSlug };
  root.PFDoc = API;
  if (isNode && typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
