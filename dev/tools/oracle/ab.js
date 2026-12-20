// 자동 빌더 — 지금 앱(index.html)의 실제 빌더 함수를 불러 표본 캐릭터를 만든다.
// 페이지에 주입해서 window.AB 로 쓴다. 저장소 코드는 건드리지 않는다.
(function () {
  const ATTRS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const num = (id) => { const e = document.getElementById(id); if (!e) return null; const t = (e.value !== undefined && e.tagName !== 'DIV' && e.tagName !== 'SPAN') ? e.value : e.textContent; const n = parseInt(String(t).replace(/[^\d\-]/g, ''), 10); return isNaN(n) ? null : n; };
  const rank = (sk) => parseInt((document.getElementById('sk-prof-' + sk) || {}).value || '0', 10) || 0;
  const log = [];
  const note = (m) => log.push(m);

  function commit(type, obj, choices) {
    openModal(type);
    modalSelected = obj;
    if (choices) _modalChoices = choices;
    confirmModal();
  }

  // 능력치 우선순위: 핵심 능력치 → 클래스별 선호
  const PRIO = {
    alchemist: ['int', 'dex', 'con', 'wis'], barbarian: ['str', 'con', 'dex', 'wis'], bard: ['cha', 'dex', 'con', 'wis'],
    champion: ['str', 'con', 'cha', 'wis'], cleric: ['wis', 'con', 'dex', 'cha'], druid: ['wis', 'con', 'dex', 'int'],
    fighter: ['str', 'con', 'dex', 'wis'], investigator: ['int', 'dex', 'con', 'wis'], monk: ['dex', 'str', 'con', 'wis'],
    oracle: ['cha', 'con', 'dex', 'wis'], ranger: ['dex', 'str', 'con', 'wis'], rogue: ['dex', 'con', 'wis', 'cha'],
    sorcerer: ['cha', 'con', 'dex', 'wis'], swashbuckler: ['dex', 'cha', 'con', 'wis'], witch: ['int', 'con', 'dex', 'wis'],
    wizard: ['int', 'con', 'dex', 'wis'],
  };

  function setBoosts(cfg) {
    const cls = state.selectedClass, anc = state.selectedAncestry, bg = state.selectedBackground;
    const prio = (PRIO[cls.id] || ATTRS).concat(ATTRS).filter((a, i, arr) => arr.indexOf(a) === i);
    // 핵심 능력치
    const keys = (typeof getEffectiveClassKeyAttrs === 'function') ? getEffectiveClassKeyAttrs() : (cls.key_attrs || []);
    const key = cfg.key && keys.includes(cfg.key) ? cfg.key : (prio.find(a => keys.includes(a)) || keys[0]);
    if (key) _onBoostSelect('__clsKey', 0, key);
    // 혈통: 택1 풀 → 자유
    const fixed = state.boosts.ancFixed || [];
    const ancChoice = (anc.boost_choices && anc.boost_choices[0]) || null;
    let i = 0;
    if (ancChoice && ancChoice.length) { const v = prio.find(a => ancChoice.includes(a) && !fixed.includes(a)) || ancChoice[0]; _onBoostSelect('ancFree', 0, v); i = 1; }
    const nFree = (anc.free_boosts || 0) + (ancChoice && ancChoice.length ? 1 : 0);
    for (; i < nFree; i++) {
      const taken = fixed.concat(state.boosts.ancFree || []);
      const v = prio.find(a => !taken.includes(a)); if (v) _onBoostSelect('ancFree', i, v);
    }
    // 배경: 택1 풀 + 자유
    const choice = bg.boost_choice || [];
    if (choice.length) {
      const v = prio.find(a => choice.includes(a)) || choice[0];
      _onBoostSelect('bgFixed', 0, v);
      for (let k = 0; k < (bg.boost_free || 0); k++) { const taken = (state.boosts.bgFixed || []).concat(state.boosts.bgFree || []); const f = prio.find(a => !taken.includes(a)); if (f) _onBoostSelect('bgFree', k, f); }
    } else {
      const n = (bg.boost_fixed || []).length + (bg.boost_free || 0) || 2;
      for (let k = 0; k < n; k++) { const taken = state.boosts.bg || []; const f = prio.find(a => !taken.includes(a)); if (f) _onBoostSelect('bg', k, f); }
    }
    // 레벨별 자유 증강 4개
    [1, 5, 10, 15, 20].forEach(L => {
      if (L > cfg.level) return;
      const k = 'lv' + L; state.boosts[k] = [];
      prio.slice(0, 4).forEach(a => _onBoostFree(k, a));
    });
  }

  function setSkills(cfg) {
    const cls = state.selectedClass;
    // 클래스 택1 기술
    (cls.choice_skill_groups || []).forEach((grp, gi) => {
      const v = grp.find(s => rank(s) === 0) || grp[0];
      if (!state.classSkillChoices) state.classSkillChoices = [];
      state.classSkillChoices[gi] = v;
    });
    recalcAll();
    // 기술 훈련: 남는 슬롯을 아직 미훈련 기술로 채움(정해진 순서)
    const order = ['athletics', 'acrobatics', 'stealth', 'intimidation', 'medicine', 'survival', 'society', 'diplomacy', 'deception', 'nature', 'religion', 'arcana', 'occultism', 'crafting', 'thievery', 'performance'];
    for (let guard = 0; guard < 20; guard++) {
      const slots = state.trainableSkillSlots || 0;
      const cur = ((state.growth[1] || {}).skillTraining || []);
      const filled = cur.filter(Boolean).length;
      if (filled >= slots) break;
      const v = order.find(s => rank(s) === 0 && !cur.includes(s));
      if (!v) break;
      let idx = cur.findIndex(x => !x); if (idx < 0) idx = cur.length;
      growthSkillTrainingChanged(idx, v);
    }
    // 기술 증가
    const incs = ((cls.growth || {}).skillIncrease || []).filter(L => L <= cfg.level).sort((a, b) => a - b);
    incs.forEach(L => {
      const cand = SKILLS.filter(s => !s.isLore).map(s => ({ id: s.id, r: rank(s.id) }))
        .filter(s => s.r >= 2 && s.r < 8 && (s.r < 4 || (s.r === 4 && L >= 7) || (s.r === 6 && L >= 15)))
        .sort((a, b) => b.r - a.r || order.indexOf(a.id) - order.indexOf(b.id));
      if (cand[0]) growthSkillIncreaseChanged(L, cand[0].id); else note('skillIncrease L' + L + ': 후보 없음');
    });
  }

  // 정적 규칙(항상 적용/시트 상태 조건)을 가진 재주를 우선해 자동화 정확도를 시험한다.
  const STATIC_KEYS = new Set(['FlatModifier', 'ActiveEffectLike', 'GrantItem', 'BaseSpeed', 'Sense', 'Resistance', 'Weakness', 'Immunity', 'MartialProficiency', 'Strike', 'DexterityModifierCap', 'CriticalSpecialization']);
  function featScore(f) {
    const rules = ((f._doc && f._doc.system && f._doc.system.rules) || []);
    if (rules.some(r => r.key === 'ChoiceSet')) return -1;                    // 선택이 딸린 재주는 1차 표본에서 제외
    if (typeof EFFECTS_DB !== 'undefined' && EFFECTS_DB[f.id] && EFFECTS_DB[f.id].choice) return -1;
    if ((f.traitSlugs || []).includes('dedication') || f.category === 'archetype') return -1;
    const stat = rules.filter(r => STATIC_KEYS.has(r.key));
    if (stat.some(r => !r.predicate || !r.predicate.length)) return 3;        // 조건 없는 정적 규칙
    if (stat.length) return 2;
    if (rules.length) return 1;
    return 0;
  }

  function pickFeats(cfg) {
    const table = getGrowthTable(state.selectedClass);
    const slots = [['ancestryFeat', 'ancestry'], ['classFeat', 'class'], ['generalFeat', 'general'], ['skillFeat', 'skill']];
    const picked = [];
    for (let L = 1; L <= cfg.level; L++) {
      const plan = table[L] || {};
      slots.forEach(([key, type]) => {
        if (!plan[key]) return;
        if (key === 'ancestryFeat' && !state.selectedAncestry) return;
        const want = cfg.feats && cfg.feats[L + ':' + key];
        growthPickFeat(L, key, type);
        let list = [];
        try { list = filterFeats(); } catch (e) { note('filterFeats ' + L + key + ': ' + e.message); }
        let cand = list.filter(f => { try { return _checkPrereqs(f); } catch (e) { return false; } })
          .map(f => ({ f, s: featScore(f) })).filter(x => x.s >= 0)
          .sort((a, b) => b.s - a.s || b.f.feat_level - a.f.feat_level || String(a.f.id).localeCompare(String(b.f.id)));
        let choice = want ? (list.find(f => f.id === want) || null) : (cand[0] && cand[0].f);
        if (!choice) { note('feat L' + L + ' ' + key + ': 후보 없음(' + list.length + ')'); try { closeModal(); } catch (e) {} return; }
        modalSelected = choice;
        try { confirmModal(); picked.push({ L, key, id: choice.id, en: choice.name_en, score: featScore(choice) }); }
        catch (e) { note('confirm feat ' + choice.id + ': ' + e.message); try { closeModal(); } catch (e2) {} }
      });
    }
    return picked;
  }

  function giveItem(slug, mode) {
    const item = PF2eEquip.getEquipLegacy(slug);
    if (!item) { note('item 없음: ' + slug); return false; }
    modalSelected = item; _equipGiveMode = mode || null;
    try { equipBrowseGive(); } catch (e) { note('give ' + slug + ': ' + e.message); return false; }
    return true;
  }

  function readStats() {
    const s = { level: getLevel(), hp: num('hp-max'), ac: num('val-ac'), fort: num('val-fort'), ref: num('val-ref'), will: num('val-will'), perception: num('val-perc'), classDC: num('val-classdc'), speed: num('speed'), spellDC: num('spell-dc-val'), spellAtk: num('spell-atk-val') };
    s.abilities = {}; ATTRS.forEach(a => { s.abilities[a] = num('mod-' + a); });
    s.skills = {}; s.skillRanks = {};
    SKILLS.filter(x => !x.isLore).forEach(x => { s.skills[x.id] = num('sk-val-' + x.id); s.skillRanks[x.id] = rank(x.id); });
    s.profs = collectData().profs;
    s.strikes = (state.weapons || []).map(w => { let hit = null, dmg = null; try { hit = calcWeaponHit(w); } catch (e) {} try { dmg = calcWeaponDamage(w); } catch (e) {} return { name: w.name, hit, dmg }; });
    return s;
  }

  async function build(cfg) {
    log.length = 0;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const anc = PF2eAnc.getAncestryLegacy(cfg.anc);
    let her = (cfg.her && cfg.her !== 'auto') ? PF2eAnc.getHeritageLegacy(cfg.her) : null;
    if (cfg.her === 'auto') {
      // 선택이 딸리지 않은 유산 중 정적 규칙이 있는 것을 우선(자동화 시험), 같으면 id 순
      const hs = (PF2eAnc.heritageList(cfg.anc) || []).filter(h => h.ancestry === cfg.anc).map(h => {
        const rules = ((h._doc && h._doc.system && h._doc.system.rules) || []);
        const sc = rules.some(r => r.key === 'ChoiceSet') ? -1 : rules.some(r => STATIC_KEYS.has(r.key) && (!r.predicate || !r.predicate.length)) ? 2 : rules.length ? 1 : 0;
        return { h, sc };
      }).filter(x => x.sc >= 0).sort((a, b) => b.sc - a.sc || String(a.h.id).localeCompare(String(b.h.id)));
      her = hs[0] ? hs[0].h : null;
    }
    const nm = document.getElementById('f-name'); if (nm && cfg.id) nm.value = cfg.id;
    const bg = PF2eBg.getBackgroundLegacy(cfg.bg), cls = PF2eClass.getClassLegacy(cfg.cls);
    if (!anc || !bg || !cls) return { error: 'catalog: ' + [!anc && cfg.anc, !bg && cfg.bg, !cls && cfg.cls].filter(Boolean).join(',') };
    commit('ancestry', anc);
    if (her) commit('heritage', her); else note('유산 없음');
    commit('background', bg, { type: 'background' });
    commit('class', cls);
    const lv = document.getElementById('f-level'); lv.value = String(cfg.level); onLevelChange();
    await sleep(30);
    // 서브클래스
    const subs = (typeof SUBCLASS_DB !== 'undefined') ? SUBCLASS_DB.filter(x => x.class_id === cls.id) : [];
    if (subs.length) {
      const sid = cfg.sub || subs.map(s => s.id).sort()[0];
      try { pickDoctrine(sid); } catch (e) { note('pickDoctrine ' + sid + ': ' + e.message); }
    }
    if (cfg.deity) { try { selectDeity(cfg.deity); } catch (e) { note('selectDeity: ' + e.message); } }
    if (cfg.font) { state.divineFont = cfg.font; }
    if (cfg.sanct) { state.sanctification = cfg.sanct; }
    applyClassFeatures(); recalcAll();
    setBoosts(cfg); recalcAll();
    setSkills(cfg); recalcAll();
    const picked = pickFeats(cfg); recalcAll();
    (cfg.armor ? [cfg.armor] : []).forEach(s => giveItem(s, 'wear-armor'));
    (cfg.shield ? [cfg.shield] : []).forEach(s => giveItem(s, 'equip-shield'));
    (cfg.weapons || []).forEach(s => giveItem(s, null));
    applyClassFeatures(); recalcAll();
    try { renderWeapons(); } catch (e) {}
    await sleep(80);
    recalcAll();
    let exp = null; try { const o = PFExport.build(); exp = { json: o.json, warnings: o.warnings }; } catch (e) { exp = { error: e.message + ' | ' + (e.stack || '').split('\n').slice(0, 3).join(' | ') }; }
    return { cfg, picked, exp, data: JSON.parse(JSON.stringify(collectData())), stats: readStats(), notes: log.slice(),
      her: her ? her.id : null, sub: state.selectedSubclass ? { id: state.selectedSubclass.id, en: state.selectedSubclass.name_en || state.selectedSubclass.en, keys: Object.keys(state.selectedSubclass) } : null, subsAvail: subs.map(x => x.id) };
  }
  window.AB = { build, readStats };
})();
