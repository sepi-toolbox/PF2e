// ═══════════════════════════════════════════════════════════
//  Foundry VTT → Pathforge 가져오기 (PFImport)
//
//  Sepi's Pathforge Importer의 「Pathforge용 파일 받기」나 Foundry의 「데이터 내보내기」로 받은 파일(액터 JSON)을 읽어,
//  빌더의 실제 함수(혈통·클래스 확정, 증강, 재주 칸, 선택 칸, 장비 넣기)를 차례로 불러 같은 캐릭터를 만든다.
//  저장 형식을 손으로 짜 맞추지 않는다: 화면에서 사람이 고르는 것과 같은 길로 들어가야 계산 코어가 그대로 돈다.
//
//    parse(actor)  파일 → 중립 자료(순수: 화면을 건드리지 않는다)
//    apply(actor)  지금 열린 캐릭터를 비우고 그 자료대로 다시 만든다 → 결과(옮기지 못한 것 목록)
//    pick()        ⚙ 메뉴: 파일 고르기 → 확인 → apply → 결과 창
//
//  옮기지 않는 것: 6권 밖의 재주·장비·주문(목록으로 알려 준다), Foundry에서 직접 만든 물건과 효과, 동물 동료·사역마(다른 파일이다).
//  cs_export.js(앱 → Foundry)의 반대 방향이다. 시험: tools/import_test.mjs
// ═══════════════════════════════════════════════════════════
(function (root) {
  'use strict';

  const SKILL_IDS = ['acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation', 'medicine', 'nature', 'occultism', 'performance', 'religion', 'society', 'stealth', 'survival', 'thievery'];
  const COINS = { 'platinum-pieces': 'pp', 'gold-pieces': 'gp', 'silver-pieces': 'sp', 'copper-pieces': 'cp' };
  const PHYSICAL = ['weapon', 'armor', 'shield', 'equipment', 'consumable', 'backpack', 'treasure', 'ammo', 'book', 'kit'];
  const int = (v) => { const n = parseInt(v, 10); return isNaN(n) ? 0 : n; };
  const sluggify = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const camel = (s) => String(s || '').replace(/-([a-z0-9])/g, (m, c) => c.toUpperCase());
  const vals = (o) => Array.isArray(o) ? o : (o && typeof o === 'object' ? Object.keys(o).sort((a, b) => a - b).map(k => o[k]) : []);
  const byUuid = (u) => { try { return (u && typeof PF2eData !== 'undefined' && PF2eData.getByUuid) ? PF2eData.getByUuid(u) : null; } catch (e) { return null; } };

  // 항목의 식별값. 번역 모듈이 이름을 바꿔도 slug 는 그대로다. 없으면 원본 주소 → 이름 순으로 찾는다.
  function slugOf(it) {
    const sys = it.system || {};
    if (sys.slug) return sys.slug;
    const src = (it._stats && it._stats.compendiumSource) || (it.flags && it.flags.core && it.flags.core.sourceId) || null;
    const d = byUuid(src);
    if (d && d.system && d.system.slug) return d.system.slug;
    return sluggify(it.name);
  }

  // ═══ 1. 파일 → 중립 자료 ═══
  function parse(actor) {
    if (!actor || typeof actor !== 'object') throw new Error('파일을 읽을 수 없습니다.');
    if (actor.build && !actor.items) throw new Error('Pathbuilder 형식 파일입니다. Foundry 캐릭터 시트의 Pathforge Importer에서 ‘Pathforge용 파일 받기’로 받은 파일을 골라 주세요.');
    if (!Array.isArray(actor.items) || !actor.system) throw new Error('Foundry 캐릭터 파일이 아닙니다. 캐릭터 시트의 Pathforge Importer에서 ‘Pathforge용 파일 받기’로 받은 파일을 골라 주세요.');
    if (actor.type && actor.type !== 'character') throw new Error('플레이어 캐릭터만 가져올 수 있습니다. (이 파일의 종류: ' + actor.type + ')');
    const sysId = (actor.flags && actor.flags.exportSource && actor.flags.exportSource.system) || (actor._stats && actor._stats.systemId) || 'pf2e';
    if (sysId !== 'pf2e') throw new Error('패스파인더 2판 캐릭터가 아닙니다. (게임 시스템: ' + sysId + ')');

    const sys = actor.system, det = sys.details || {};
    const items = actor.items.filter(i => i && i.system).map(i => ({ id: i._id, type: i.type, name: i.name, slug: slugOf(i), sys: i.system, flags: i.flags || {} }));
    const ids = new Set(items.map(i => i.id));
    const one = (type) => items.find(i => i.type === type) || null;
    const ref = (i) => i ? { slug: i.slug, name: i.name } : null;
    const anc = one('ancestry'), bg = one('background'), cls = one('class'), her = one('heritage'), deity = one('deity');

    // 선택의 답: 규칙에 적힌 selection, 없으면 항목의 flags. 같은 재주를 두 번 가졌으면 순서대로 쌓는다.
    const answers = {};
    items.forEach(it => {
      const sel = {};
      vals(it.sys.rules).forEach(r => {
        if (!r || r.selection == null) return;
        if (r.key === 'ChoiceSet') sel[r.flag || camel(it.slug)] = r.selection;
        else if (r.key === 'RollOption' && r.option) sel[camel(r.option)] = r.selection;   // 켜 두고 하나를 고르는 효과(조상의 장수 등)
      });
      const fl = it.flags.pf2e && it.flags.pf2e.rulesSelections;
      if (fl) for (const k in fl) if (fl[k] != null && sel[k] == null) sel[k] = fl[k];
      for (const k in sel) { const a = (answers[it.slug] = answers[it.slug] || {}); (a[k] = a[k] || []).push(sel[k]); }
    });

    // 재주: 칸에 넣은 것(location "class-2")만 고른 재주다. 다른 항목이 준 것(grantedBy, 클래스·혈통이 준 특성)은 앱이 스스로 준다.
    const feats = [], loose = [];
    items.filter(i => i.type === 'feat').forEach(it => {
      const loc = it.sys.location, cat = it.sys.category || '';
      const m = typeof loc === 'string' ? /^(ancestry|class|general|skill|archetype)-(\d+)$/.exec(loc) : null;
      if (m) { feats.push({ slug: it.slug, name: it.name, type: m[1], level: +m[2] }); return; }
      const granted = !!(it.flags.pf2e && it.flags.pf2e.grantedBy) || (loc && ids.has(loc));
      if (granted || cat === 'classfeature' || cat === 'ancestryfeature') return;
      loose.push({ slug: it.slug, name: it.name, loc: loc || null });
    });
    const ORD = { ancestry: 0, class: 1, general: 2, skill: 3, archetype: 4 };
    feats.sort((a, b) => a.level - b.level || ORD[a.type] - ORD[b.type]);

    // 증강
    const picks = (o) => vals(o).filter(b => b && Array.isArray(b.value)).map(b => ({ pool: b.value.slice(), selected: b.selected || (b.value.length === 1 ? b.value[0] : null) }));
    const lvBoosts = {};
    const bb = sys.build && sys.build.attributes && sys.build.attributes.boosts;
    if (bb) for (const k in bb) if (Array.isArray(bb[k])) lvBoosts[int(k)] = bb[k].slice();
    const boosts = { key: (det.keyability && det.keyability.value) || null, ancestry: anc ? picks(anc.sys.boosts) : [], background: bg ? picks(bg.sys.boosts) : [], levels: lvBoosts,
      alternate: (anc && Array.isArray(anc.sys.alternateAncestryBoosts)) ? anc.sys.alternateAncestryBoosts.slice() : [], manual: !!(sys.build && sys.build.attributes && sys.build.attributes.manual) };

    const skills = {};
    SKILL_IDS.forEach(id => { skills[id] = int(sys.skills && sys.skills[id] && sys.skills[id].rank); });
    const lores = items.filter(i => i.type === 'lore').map(i => ({ name: i.name, rank: Math.max(1, int(i.sys.proficient && i.sys.proficient.value)) }));
    const bgLores = bg ? vals(bg.sys.trainedSkills && bg.sys.trainedSkills.lore).map(String) : [];

    const languages = [];
    vals(anc && anc.sys.languages && anc.sys.languages.value).concat(vals(det.languages && det.languages.value)).forEach(l => { if (l && !languages.includes(l)) languages.push(l); });

    // 소지품
    const gear = [], money = { pp: 0, gp: 0, sp: 0, cp: 0 };
    items.filter(i => PHYSICAL.includes(i.type)).forEach(it => {
      const s = it.sys, qty = s.quantity == null ? 1 : int(s.quantity);
      if (it.type === 'treasure' && (COINS[it.slug] || s.category === 'coin') && COINS[it.slug]) { money[COINS[it.slug]] += qty; return; }
      const eq = s.equipped || {}, r = s.runes || {};
      const sp = s.spell && s.spell.system ? s.spell : null, loc = (sp && sp.system.location) || {}, mine = it.flags['sepi-pathforge-importer'] || {}, u = s.uses || s.frequency || {};
      gear.push({ id: it.id, type: it.type, staffText: it.type === 'weapon' && (it.slug === 'staff' || s.baseItem === 'staff') ? String((s.description && s.description.value) || '') : '',
        // 담긴 주문: 두루마리와 완드는 Foundry 가 물건에 넣어 둔 주문, 직접 담은 지팡이는 임포터가 남긴 표식이나 설명의 목록
        spells: sp ? [{ slug: slugOf(sp), name: sp.name, rank: int(loc.heightenedLevel) || int(sp.system.level && sp.system.level.value) || 1 }] : vals(mine.spells),
        used: int(u.max) > 0 && u.value != null ? Math.max(0, int(u.max) - int(u.value)) : 0, slug: it.slug, base: s.baseItem || null, name: it.name, qty,
        unidentified: s.identification && s.identification.status === 'unidentified' && s.identification.unidentified ? String(s.identification.unidentified.name || '') : '',
        container: (s.containerId && ids.has(s.containerId)) ? s.containerId : null,
        worn: it.type === 'armor' ? (eq.inSlot === true || (eq.carryType === 'worn' && eq.inSlot !== false)) : false,
        held: eq.carryType === 'held' || int(eq.handsHeld) > 0, invested: eq.invested === true,
        runes: { potency: int(r.potency), striking: int(r.striking), resilient: int(r.resilient), reinforcing: int(r.reinforcing), property: vals(r.property).filter(Boolean).map(String) } });
    });

    // 주문
    const entries = items.filter(i => i.type === 'spellcastingEntry').map(e => {
      const slots = {};
      for (const k in (e.sys.slots || {})) { const m = /^slot(\d+)$/.exec(k); if (!m) continue; const sl = e.sys.slots[k] || {}; slots[+m[1]] = { max: int(sl.max), prepared: vals(sl.prepared).map(p => p && p.id).filter(Boolean) }; }
      return { id: e.id, name: e.name, kind: (e.sys.prepared && e.sys.prepared.value) || '', tradition: (e.sys.tradition && e.sys.tradition.value) || '', ability: (e.sys.ability && e.sys.ability.value) || '', slots };
    });
    const spells = items.filter(i => i.type === 'spell').map(s => {
      const loc = s.sys.location || {}, cantrip = vals(s.sys.traits && s.sys.traits.value).includes('cantrip');
      return { id: s.id, slug: s.slug, name: s.name, entry: loc.value || null, ritual: !!s.sys.ritual, cantrip, rank: cantrip ? 0 : (int(loc.heightenedLevel) || int(s.sys.level && s.sys.level.value) || 1), signature: loc.signature === true };
    });

    const res = sys.resources || {}, hp = (sys.attributes && sys.attributes.hp) || {};
    return {
      name: String(actor.name || '').trim() || '이름 없는 캐릭터', level: Math.min(20, Math.max(1, int(det.level && det.level.value) || 1)), xp: int(det.xp && det.xp.value),
      heroPoints: res.heroPoints ? int(res.heroPoints.value) : 1, hp: hp.value == null ? null : int(hp.value), hpTemp: int(hp.temp),
      ancestry: ref(anc), heritage: ref(her), background: ref(bg), cls: ref(cls), deity: ref(deity),
      itemSlugs: items.map(i => i.slug), answers, feats, looseFeats: loose, boosts, skills, lores, bgLores, languages,
      gear, money, entries, spells, formulas: vals(sys.crafting && sys.crafting.formulas).map(f => f && f.uuid).filter(Boolean),
    };
  }

  // ═══ 2. 중립 자료 → 지금 화면의 캐릭터 ═══
  const el = (id) => document.getElementById(id);
  const setv = (id, v) => { const e = el(id); if (e) e.value = v; };
  const rankOf = (sk) => int((el('sk-prof-' + sk) || {}).value) / 2;   // 화면의 숙련 칸: 0·2·4·6·8
  const koName = (d, fallback) => String((d && (d.name_ko || d.name)) || fallback || '').split(' (')[0];

  function commit(type, obj, choices) {
    openModal(type); modalSelected = obj;
    if (choices) _modalChoices = choices;
    confirmModal();
  }
  const core = () => { try { return (typeof PFBridge !== 'undefined' && PFBridge.current) ? PFBridge.current() : null; } catch (e) { return null; } };

  function setBoosts(spec, rep) {
    const b = spec.boosts, anc = state.selectedAncestry, bg = state.selectedBackground;
    if (b.manual) rep.notes.push('Foundry에서 능력치를 직접 입력한 캐릭터입니다. 증강은 기록된 것만 옮겼으니 능력치를 확인해 주세요.');
    const keys = (typeof getEffectiveClassKeyAttrs === 'function') ? getEffectiveClassKeyAttrs() : ((state.selectedClass || {}).key_attrs || []);
    if (b.key && (!keys.length || keys.includes(b.key))) _onBoostSelect('__clsKey', 0, b.key);
    // 혈통: 정해진 증강은 앱이 넣는다. 고르는 것만 — 좁은 선택지부터(앱의 칸 순서와 같다)
    if (anc) {
      const fixed = state.boosts.ancFixed || [];
      let free = b.ancestry.filter(x => x.pool.length > 1 && x.selected).sort((x, y) => x.pool.length - y.pool.length).map(x => x.selected);
      // 대체 증강(정해진 증강 대신 자유 증강 2개): 자유 증강만 있는 혈통이면 같은 것이다. 정해진 증강이 있는 혈통은 앱에 그 칸이 없다
      if (b.alternate.length) { if (!fixed.length) free = b.alternate.slice(); else rep.notes.push('혈통의 대체 증강(자유 증강 2개)을 쓴 캐릭터입니다. 혈통 증강이 다르게 들어갔으니 확인해 주세요.'); }
      let i = 0; free.forEach(v => { if (fixed.includes(v) || (state.boosts.ancFree || []).includes(v)) return; _onBoostSelect('ancFree', i++, v); });
    }
    if (bg) {
      const sel = b.background.filter(x => x.selected), narrow = sel.filter(x => x.pool.length < 6), wide = sel.filter(x => x.pool.length >= 6);
      if ((bg.boost_choice || []).length) {
        if (narrow[0]) _onBoostSelect('bgFixed', 0, narrow[0].selected);
        let k = 0; narrow.slice(1).concat(wide).forEach(x => { if ((state.boosts.bg || []).includes(x.selected)) return; _onBoostSelect('bgFree', k++, x.selected); });
      } else {
        let k = 0; sel.forEach(x => { if ((state.boosts.bg || []).includes(x.selected)) return; _onBoostSelect('bg', k++, x.selected); });
      }
    }
    [1, 5, 10, 15, 20].forEach(L => {
      if (L > spec.level) return;
      const k = 'lv' + L; state.boosts[k] = [];
      (b.levels[L] || []).slice(0, 4).forEach(a => _onBoostFree(k, a));
    });
  }

  // 클래스가 둘 중 하나를 고르게 하는 기술(파이터의 곡예·운동): Foundry에서 고른 답이 있으면 그것, 없으면 훈련된 쪽
  function setClassSkills(spec) {
    const cls = state.selectedClass, want = spec.skills, picked = [];
    for (const k in spec.answers) for (const f in spec.answers[k]) spec.answers[k][f].forEach(v => { if (typeof v === 'string') picked.push(v); });
    (cls.choice_skill_groups || []).forEach((grp, gi) => {
      if (!state.classSkillChoices) state.classSkillChoices = [];
      const own = ((spec.answers[spec.cls.slug] || {}));
      const mine = grp.find(s => Object.keys(own).some(f => own[f].includes(s)));
      state.classSkillChoices[gi] = mine || grp.find(s => want[s] >= 1 && rankOf(s) === 0) || grp.find(s => want[s] >= 1) || grp[0];
    });
  }

  // 고르는 재주 찾기. 같은 이름의 클래스 특성이 있는 재주는 앱에서 식별값 끝에 -feat 가 붙는다(생명력 흡수 등)
  function featOf(slug) {
    const pick = (id) => { let d = null; try { d = PF2eFeat.getFeatLegacy(id); } catch (e) {} return d; };
    const a = pick(slug), b = pick(slug + '-feat');
    if (a && a.acquisition === 'auto' && b) return b;
    return a || b;
  }

  function setFeats(spec, rep, miss) {
    const table = getGrowthTable(state.selectedClass) || {};
    const KEY = { ancestry: 'ancestryFeat', class: 'classFeat', general: 'generalFeat', skill: 'skillFeat' };
    let n = 0;
    spec.feats.forEach(f => {
      const key = KEY[f.type];
      if (!key || !(table[f.level] || {})[key] || f.level > spec.level) { miss('재주', f.name, f.type === 'archetype' ? '무료 아키타입 재주 칸은 아직 없습니다' : f.level + '레벨에 맞는 칸이 없습니다'); return; }
      const fd = featOf(f.slug);
      if (!fd) { miss('재주', f.name, 'Pathforge에 없는 재주'); return; }
      try { growthPickFeat(f.level, key, f.type); modalSelected = fd; confirmModal(); n++; }
      catch (e) { miss('재주', f.name, '넣는 중 오류: ' + e.message); }
      try { closeModal(); } catch (e) {}
    });
    spec.looseFeats.forEach(f => miss('재주', f.name, '칸 없이 덤으로 받은 재주'));
    rep.counts.feats = n;
  }

  // 재주·특성이 묻는 선택: 빌더의 선택 칸으로 하나씩 답한다. 답하면 목록이 바뀌므로 처음부터 다시 본다.
  function answerChoices(spec, rep, last) {
    const turn = {}, failed = new Set(), have = new Set(spec.itemSlugs.concat(spec.spells.map(s => s.slug)));
    const want = (c) => {
      const a = spec.answers[c.item] && spec.answers[c.item][c.flag]; if (!a || !a.length) return undefined;
      const m = (turn[c.item + '/' + c.flag] = turn[c.item + '/' + c.flag] || {});
      if (!(c.key in m)) m[c.key] = Object.keys(m).length;
      return a[Math.min(m[c.key], a.length - 1)];
    };
    const same = (o, a) => {
      if (JSON.stringify(o.value) === JSON.stringify(a) || o.slug === a) return true;
      if (typeof a !== 'string') return false;
      const d = a.startsWith('Compendium.') ? byUuid(a) : null;
      if (d && d.system && d.system.slug && d.system.slug === o.slug) return true;
      return typeof o.value === 'string' && sluggify(o.value) === sluggify(a);
    };
    let n = 0;
    for (let guard = 0; guard < 120; guard++) {
      const S = core(); if (!S) break; let moved = false;
      for (const c of (S.choices || [])) {
        if (c.how != null) continue;
        const a = want(c); if (a == null) continue;
        const id = c.key + '/' + c.flag; if (failed.has(id)) continue;
        const opts = PFCore.optionsFor(S, c.index);
        if (!opts) { _onCoreChoice(c.index, String(a), true); n++; moved = true; break; }
        const i = opts.findIndex(o => same(o, a));
        if (i < 0) { failed.add(id); continue; }   // 앱의 선택지에 없는 답(6권 밖의 신격 등): 끝에 "아직 고르지 않은 선택"으로 알린다
        _onCoreChoice(c.index, String(i)); n++; moved = true; break;
      }
      if (!moved) break;
    }
    // 답이 적혀 있지 않은 선택(앱이 보탠 선택 등): 이 캐릭터가 가진 것으로 답을 알 수 있으면 고른다.
    //   · 주문 전통을 묻는 선택 → 그 종류(선천·집중)의 시전 항목이 쓰는 전통이 선택지 가운데 꼭 하나일 때
    //   · 그 밖 → 선택지 가운데 캐릭터가 가진 것(재주·특성·주문)이 꼭 하나이고 앱에는 아직 없을 때
    const TRADS = ['arcane', 'divine', 'occult', 'primal'];
    const entryOf = (sp) => spec.entries.find(e => e.id === sp.entry) || null;
    const tradsOf = (kind) => new Set(spec.entries.filter(e => e.kind === kind && spec.spells.some(sp => sp.entry === e.id)).map(e => e.tradition));
    const spellsIn = (kind, trad) => new Set(spec.spells.filter(sp => { const e = entryOf(sp); return e && e.kind === kind && (!trad || e.tradition === trad); }).map(sp => sp.slug));
    for (let guard = 0; guard < 40; guard++) {
      const S = core(); if (!S) break; let moved = false;
      const mine = new Set((S.items || []).map(i => i.slug)); ['cantrip', 'known', 'focus', 'innate'].forEach(k => ((state.spells || {})[k] || []).forEach(x => { if (x && x.id) mine.add(x.id); }));
      for (const c of (S.choices || [])) {
        if (c.how != null || c.value != null) continue;
        const opts = PFCore.optionsFor(S, c.index); if (!opts || !opts.length) continue;
        const kind = /innate/i.test(c.flag) ? 'innate' : /focus/i.test(c.flag) ? 'focus' : null;
        let hit = [];
        if (opts.every(o => TRADS.includes(o.value))) { if (kind) { const t = tradsOf(kind); hit = opts.map((o, i) => ({ o, i })).filter(x => t.has(x.o.value)); } }
        else {
          hit = opts.map((o, i) => ({ o, i })).filter(x => x.o.slug && have.has(x.o.slug) && !mine.has(x.o.slug));
          if (hit.length > 1 && kind) { const sib = (S.choices || []).find(x => x !== c && x.key === c.key && TRADS.includes(x.value)); const pool = spellsIn(kind, sib ? sib.value : null); hit = hit.filter(x => pool.has(x.o.slug)); }
        }
        if (hit.length !== 1) continue;
        _onCoreChoice(c.index, String(hit[0].i)); n++; moved = true; break;
      }
      if (!moved) break;
    }
    // 매일 고르는 것(임시 숙련 등)은 효과 칸에서 고른다
    const S2 = core();
    ((S2 && S2.toggles) || []).forEach(t => {
      if (!t.always || !(t.suboptions || []).length || t.sub != null) return;
      const a = spec.answers[t.item] && spec.answers[t.item][camel(t.option)];
      // 고른 적이 없으면 Foundry는 고를 수 있는 첫 선택지를 쓴다
      const v = (a && a[0] != null && t.suboptions.some(o => o.value === a[0])) ? a[0] : (last ? t.suboptions[0].value : null);
      if (v != null) { _onCoreToggleSub(t.option, v); n++; }
    });
    rep.counts.choices = (rep.counts.choices || 0) + n;
  }

  // 기술: Foundry는 "몇 레벨에 무엇을 올렸는지"를 적어 두지 않는다. 최종 등급만 알 수 있으므로,
  //   클래스·배경·재주가 준 것을 뺀 나머지를 1레벨 훈련 칸과 기술 향상 칸에 낮은 레벨부터 채운다.
  function setSkills(spec, rep) {
    const cls = state.selectedClass, want = spec.skills, KO = (id) => { const s = (typeof SKILLS !== 'undefined' ? SKILLS : []).find(x => x.id === id); return s ? (s.name || s.name_ko || id) : id; };
    for (const id of SKILL_IDS) {
      if (!(want[id] >= 1) || rankOf(id) > 0) continue;
      const cur = ((state.growth[1] || {}).skillTraining || []), slots = state.trainableSkillSlots || 0;
      if (cur.includes(id)) continue;
      let idx = -1; for (let i = 0; i < slots; i++) if (!cur[i]) { idx = i; break; }
      if (idx < 0) break;
      growthSkillTrainingChanged(idx, id);
    }
    const incs = ((cls.growth || {}).skillIncrease || []).filter(L => L <= spec.level).sort((a, b) => a - b);
    incs.forEach(L => {
      const cand = SKILL_IDS.map(id => ({ id, have: rankOf(id), gap: want[id] - rankOf(id) }))
        .filter(s => s.gap > 0 && (s.have < 2 || (s.have === 2 && L >= 7) || (s.have === 3 && L >= 15)))
        .sort((a, b) => b.gap - a.gap || b.have - a.have || SKILL_IDS.indexOf(a.id) - SKILL_IDS.indexOf(b.id));
      if (cand[0]) growthSkillIncreaseChanged(L, cand[0].id);
    });
    const R = ['미숙련', '숙련', '전문가', '달인', '전설'];
    const left = SKILL_IDS.filter(id => want[id] > rankOf(id)).map(id => KO(id) + '(Foundry ' + R[want[id]] + ', 여기 ' + R[rankOf(id)] + ')');
    if (left.length) rep.notes.push('기술 등급을 다 맞추지 못했습니다. 훈련과 향상 칸이 모자랍니다: ' + left.join(', '));
  }

  function setLores(spec, rep) {
    recalcAll();
    const G = (typeof PF2eAnc !== 'undefined' && PF2eAnc._glossary) || null;
    const norm = (n) => String(n || '').replace(/\s*(지식|lore)\s*$/i, '').replace(/\s+/g, '').toLowerCase();
    const ko = (n) => { let k = null; try { k = G && G.loreKo ? G.loreKo(n) : null; } catch (e) {} return (k && k !== n) ? k : null; };
    const srcs = (state._loreSources || []).slice();
    const mine = new Set(); srcs.forEach(s => { if (s && s.name) mine.add(norm(s.name)); });
    spec.bgLores.forEach(n => { mine.add(norm(n)); const k = ko(n); if (k) mine.add(norm(k)); });
    const rest = spec.lores.filter(l => !(mine.has(norm(l.name)) || (ko(l.name) && mine.has(norm(ko(l.name))))));
    const show = (l) => String(ko(l.name) || l.name).replace(/\s*(지식|lore)\s*$/i, '').trim();
    // 이름을 적는 지식(「추가 지식」 등)의 빈 이름부터 채우고, 그래도 Foundry 쪽이 더 많으면 직접 추가한 지식으로 넣는다
    let n = 0;
    for (let guard = 0; guard < 12 && rest.length; guard++) {
      const S = core(), c = S && (S.choices || []).find(c => c.how == null && c.value == null && !PFCore.optionsFor(S, c.index) && /lore|지식/i.test(String(c.flag) + ' ' + String(c.prompt)));
      if (!c) break;
      _onCoreChoice(c.index, show(rest.shift()), true); n++;
    }
    const blanks = (state._loreSources || []).filter(s => s && !s.name && !s.fixed && s.ref && typeof s.ref === 'object');
    while (rest.length && blanks.length) { blanks.shift().ref.choice = show(rest.shift()); n++; }
    let room = spec.lores.length - (state._loreSources || []).length;
    while (rest.length && room > 0) { const l = rest.shift(); (state.customLores = state.customLores || []).push({ name: show(l), rank: Math.min(8, l.rank * 2) }); room--; n++; }
    rep.counts.lores = n;
  }

  // 소지품
  function setGear(spec, rep, miss) {
    const legacy = (k) => { try { return (k && PF2eEquip.getEquipLegacy(k)) || null; } catch (e) { return null; } };
    const SHIELD_ADD = { 'shield-boss': 'boss', 'shield-spikes': 'spikes' };
    const cat = (typeof getRuneCatalog === 'function') ? getRuneCatalog() : [];
    const find = (g) => {
      const adv = PFAdventure.byName('equipment', g.unidentified || g.name); if (adv) return PF2eEquip.toLegacy(adv);
      const d = legacy(g.slug) || legacy(g.base);
      if (d && d.id === 'staff' && staffSpells(g).length) return GearUses.blankStaff() || d;
      return cat.find(r => r.id === g.slug) || d;
    };
    const quiet = (fn) => { _equipQuiet = true; try { return fn(); } finally { _equipQuiet = false; } };   // 무게 한도와 주문 고르는 창을 건너뛴다
    const give = (d, mode) => { const before = state.equip.length; modalSelected = d; _equipGiveMode = mode || null; quiet(equipBrowseGive); return state.equip.length > before ? before : state.equip.findIndex(e => e && e._data === d); };
    const typeOf = (d) => d.damage !== undefined ? 'weapon' : d.hardness !== undefined ? 'shield' : d.ac_bonus !== undefined ? 'armor' : null;
    const bulkOf = (d) => typeof d.bulk === 'number' ? d.bulk : (d.bulk === 'L' ? 0.1 : 0);
    const plain = (d, g) => d.runeType ? Object.assign(_runeEntry(d), { qty: g.qty }) : ({ name: d.name_ko || d.name, qty: g.qty, bulk: bulkOf(d), _type: typeOf(d), _data: d, _invCat: d.invCat || null, _broken: false });
    const GRADE = ['', '', '-greater', '-major'], REIN = ['minor', 'lesser', 'moderate', 'greater', 'major', 'supreme'];
    // 물건에 새긴 룬 → 우리 룬 목록의 항목
    const runesOf = (g, t) => {
      const r = g.runes, want = [], kind = t === 'armor' ? 'armor' : 'weapon';
      if (t === 'shield') { if (r.reinforcing) want.push([x => x.id === 'reinforcing-rune-' + REIN[r.reinforcing - 1], '방패 강화']); }
      else {
        if (r.potency) want.push([x => x.id === kind + '-potency-' + r.potency, '위력 +' + r.potency]);
        if (r.striking && t === 'weapon') want.push([x => x.id === 'striking' + GRADE[r.striking], '강타']);
        if (r.resilient && t === 'armor') want.push([x => x.id === 'resilient' + GRADE[r.resilient], '탄력']);
        r.property.forEach(k => want.push([x => x.attachTo === kind && x.runeType === 'property' && PFExport.runeKey(x.id) === k, k]));
      }
      return want.map(([hit, label]) => { const x = cat.find(hit); if (!x) miss('룬', g.name + '의 ' + label, 'Pathforge에 없거나 닫힌 책의 룬'); return x; }).filter(Boolean);
    };
    // 완성품은 새겨진 룬을 스스로 지니고 있다. 그보다 더 새긴 것만 옮긴다
    const extraRunes = (d, g, t) => {
      const doc = PF2eData.ref('equipment', d.id), b = (doc && doc.system && doc.system.runes) || {}, own = vals(b.property).filter(Boolean).map(String), r = g.runes;
      const more = (k) => r[k] > int(b[k]) ? r[k] : 0;
      return runesOf({ name: g.name, runes: { potency: more('potency'), striking: more('striking'), resilient: more('resilient'), reinforcing: more('reinforcing'), property: r.property.filter(k => !own.includes(k)) } }, t);
    };
    // 직접 만든 지팡이의 설명에서 "N랭크 주문, 주문"을 읽는다
    function staffSpells(g) {
      if (g.spells.length || !g.staffText) return g.spells;
      const out = [];
      g.staffText.split(/<strong>/i).slice(1).forEach(part => {
        const h = /^\s*(캔트립|소마법|Cantrips?|(\d+)\s*랭크|(\d+)(?:st|nd|rd|th))/i.exec(part); if (!h) return;
        const rank = int(h[2] || h[3]);
        for (const m of part.matchAll(/@UUID\[([^\]]+)\](?:\{([^}]*)\})?/g)) { const doc = byUuid(m[1]); if (doc && /spells-srd/.test(m[1])) out.push({ slug: doc.system && doc.system.slug, name: m[2] || doc.name, rank }); }
      });
      return out;
    }
    // 담긴 주문과 쓴 횟수
    const fill = (e, g) => {
      const list = staffSpells(g), pick = list.length && GearUses.spells(e);
      if (pick && pick.pick) {
        const got = [];
        list.forEach(x => { let sp = null; try { sp = PF2eSpell.getSpellLegacy(x.slug) || PF2eSpell.getSpellLegacy(x.name); } catch (e2) {} if (!sp) { miss('주문', g.name + '에 담긴 ' + x.name, 'Pathforge에 없거나 닫힌 책의 주문'); return; } got.push({ id: sp.id, name: sp.name_ko || sp.name, rank: sp.is_cantrip ? 0 : int(x.rank) || sp.rank }); });
        if (got.length) e._spells = pick.pick === 'one' ? [Object.assign(got[0], { rank: got[0].rank && pick.rank })] : got;
      }
      const t = g.used ? GearUses.tracks(e).filter(x => !x.over && x.key !== 'c' && !x.up) : [];
      if (t.length === 1) e._used = Object.assign({}, e._used, { [t[0].key]: Math.min(t[0].max, g.used) });
    };
    let n = 0, wornArmor = false, heldShield = -1, spareArms = 0;
    const tops = spec.gear.filter(g => !g.container), inside = spec.gear.filter(g => g.container), adds = [];

    tops.forEach(g => {
      const d = find(g);
      if (!d && g.type === 'backpack' && inside.some(x => x.container === g.id)) return;   // 목록에 없는 용기: 아래에서 그 이름의 보관 용기로 만든다
      if (!d) { miss('소지품', g.name + (g.qty > 1 ? ' ×' + g.qty : ''), 'Pathforge에 없는 물건'); return; }
      if (SHIELD_ADD[g.slug]) { adds.push(g); return; }
      const t = typeOf(d);
      try {
        const worn = t === 'armor' && g.worn && !wornArmor, first = t === 'shield' && heldShield < 0 && (g.held || !tops.some(x => x !== g && x.type === 'shield' && x.held));
        let idx = give(d, worn ? 'wear-armor' : first ? 'equip-shield' : null);
        if (worn) { wornArmor = true; idx = state.equip.findIndex(e => e && e._type === 'armor' && e._equipped); }
        if (first) heldShield = idx = state.equip.findIndex(e => e && e._type === 'shield' && e._equipped);
        if (idx < 0) { miss('소지품', g.name, '넣지 못함'); return; }
        const e = state.equip[idx]; e.qty = g.qty; if (g.invested) e._invested = true;
        if ((t === 'armor' && !worn) || (t === 'shield' && !first)) spareArms++;
        if (t) { renderWeapons(); extraRunes(d, g, t).forEach(r => engraveRune(idx, r)); }
        fill(e, g);
        n++;
      } catch (e) { miss('소지품', g.name, '넣는 중 오류: ' + e.message); }
    });
    adds.forEach(g => { const r = cat.find(x => x.id === g.slug), idx = heldShield >= 0 ? heldShield : state.equip.findIndex(e => e && e._type === 'shield'); if (r && idx >= 0) { engraveRune(idx, r); n++; } else miss('소지품', g.name, '붙일 방패가 없음'); });
    // 가방 안의 물건: 가방마다 보관 용기를 하나 만든다
    const bags = {};
    inside.forEach(g => {
      const d = find(g);
      if (!d) { miss('소지품', g.name + (g.qty > 1 ? ' ×' + g.qty : ''), 'Pathforge에 없는 물건'); return; }
      const bag = spec.gear.find(x => x.id === g.container), bd = bag ? find(bag) : null;
      const c = bags[g.container] || (bags[g.container] = { name: bd ? (bd.name_ko || bd.name) : ((bag && bag.name) || '가방'), items: [], ignoreBulk: false });
      const e = plain(d, g), t = typeOf(d), rs = t && !d.runeType ? extraRunes(d, g, t) : [];
      if (rs.length) e._runes = rs.map(_runeEntry);
      fill(e, g); c.items.push(e); n++;
    });
    if (!state.containers) state.containers = [];
    Object.keys(bags).forEach(k => state.containers.push(bags[k]));
    if (spareArms) rep.notes.push('입거나 들지 않은 갑옷과 방패 ' + spareArms + '개는 방어 탭에 여벌로 넣었습니다.');
    ['pp', 'gp', 'sp', 'cp'].forEach(c => setv('cur-' + c, spec.money[c] || ''));
    rep.counts.gear = n;
  }

  function setFormulas(spec, rep, miss) {
    let n = 0;
    spec.formulas.forEach(u => {
      const doc = byUuid(u), slug = doc && doc.system && doc.system.slug;
      let d = null; try { d = slug ? PF2eEquip.getEquipLegacy(slug) : null; } catch (e) {}
      if (!d) { miss('제조법', (doc && doc.name) || u.split('.').pop(), 'Pathforge에 없는 물건'); return; }
      if (!state.formulas) state.formulas = [];
      const name = d.name_ko || d.name;
      if (!state.formulas.some(f => f && f.name === name)) { state.formulas.push({ name, level: int(d.level) }); n++; }
    });
    rep.counts.formulas = n;
  }

  // 주문: 클래스의 시전 항목은 준비 칸(state.preparedSpells)에, 헌신의 시전 항목은 state.extraCasters 에 적는다.
  function setSpells(spec, rep, miss) {
    recalcAll();
    const S = core(), casting = (S && Array.isArray(S.casting)) ? S.casting : [];
    const main = (typeof castMain === 'function') ? castMain() : null;
    const spellOf = (sp) => { let d = null; try { d = PF2eSpell.getSpellLegacy(sp.slug); } catch (e) {} if (!d) miss('주문', sp.name, 'Pathforge에 없는 주문'); return d; };
    const byEntry = (id) => spec.spells.filter(s => s.entry === id && !s.ritual);
    const slotMax = (v) => { let n = 0; while (v && typeof v === 'object' && n++ < 20) v = v.max; return int(v); };
    const pool = spec.entries.filter(e => e.kind === 'prepared' || e.kind === 'spontaneous');
    const take = (c) => {
      const i = [pool.findIndex(e => e.tradition === c.tradition && e.kind === c.type), pool.findIndex(e => e.kind === c.type), pool.length ? 0 : -1].find(x => x >= 0);
      return (i == null || i < 0) ? null : pool.splice(i, 1)[0];
    };
    // 항목의 주문을 등급별로 편다. 준비형은 준비해 둔 것(없으면 주문서 목록), 즉흥형은 아는 주문.
    const layout = (e) => {
      const out = {}, list = byEntry(e.id), byId = {}; list.forEach(s => { byId[s.id] = s; });
      const anyPrep = e.kind === 'prepared' && Object.keys(e.slots).some(r => e.slots[r].prepared.length);
      if (anyPrep) Object.keys(e.slots).forEach(r => { e.slots[r].prepared.slice(0, e.slots[r].max || 99).forEach(id => { if (byId[id]) (out[+r] = out[+r] || []).push(byId[id]); }); });
      else list.forEach(s => (out[s.rank] = out[s.rank] || []).push(s));
      return out;
    };
    let n = 0;
    if (main) {
      const e = take(main);
      if (e) {
        const auto = new Set(); ['cantrip', 'known'].forEach(k => ((state.spells || {})[k] || []).forEach(x => { if (x && x._auto && x.id) auto.add(x.id); }));
        const lay = layout(e), prep = { cantrip: [] }, sig = {};
        Object.keys(lay).map(Number).sort((a, b) => a - b).forEach(r => {
          const key = r === 0 ? 'cantrip' : r, max = r === 0 ? (int(state.cantripSlots) || 5) : slotMax((state.spellSlots || {})[r]);
          lay[r].forEach(sp => {
            if (e.kind === 'spontaneous' && auto.has(sp.slug)) return;   // 혈통 등이 준 주문은 앱이 따로 준다
            const d = spellOf(sp); if (!d) return;
            const arr = (prep[key] = prep[key] || []);
            if (arr.length >= max) { miss('주문', sp.name, (r === 0 ? '캔트립' : r + '등급') + ' 칸이 모자랍니다'); return; }
            arr.push(d.id || sp.slug); n++;
            if (sp.signature && r > 0 && !sig[r]) sig[r] = d.id || sp.slug;
          });
        });
        state.preparedSpells = prep;
        if (Object.keys(sig).length) state.signatureSpells = sig;
      }
    }
    casting.filter(c => c.source === 'archetype' && c !== main).forEach(c => {
      const e = take(c); if (!e) return;
      const lay = layout(e), d = { cantrips: [], slots: {}, used: {} };
      Object.keys(lay).map(Number).sort((a, b) => a - b).forEach(r => {
        const max = r === 0 ? int(c.cantrips) : int((c.slots || {})[r]), arr = r === 0 ? d.cantrips : (d.slots[r] = d.slots[r] || []);
        lay[r].forEach(sp => { const sd = spellOf(sp); if (!sd) return; if (arr.length >= max) { miss('주문', sp.name, '헌신의 ' + (r === 0 ? '캔트립' : r + '등급') + ' 칸이 모자랍니다'); return; } arr.push({ id: sd.id || sp.slug, name: sd.name_ko || sd.name }); n++; });
      });
      if (!state.extraCasters || typeof state.extraCasters !== 'object') state.extraCasters = {};
      state.extraCasters[c.name] = d;
    });
    pool.forEach(e => byEntry(e.id).forEach(sp => miss('주문', sp.name, '‘' + e.name + '’에 맞는 시전 항목이 없습니다')));
    // 집중 주문·선천 주문은 재주와 선택에서 나온다. Foundry에만 있는 것은 알려 준다(집중 주문은 직접 적은 주문으로 넣는다).
    const has = (k) => new Set(((state.spells || {})[k] || []).map(x => x && (x.id || (typeof spellSlug === 'function' ? spellSlug(x.name) : x.name))).filter(Boolean));
    spec.entries.forEach(e => {
      if (e.kind === 'focus') { const mine = has('focus'); byEntry(e.id).forEach(sp => { if (mine.has(sp.slug)) return; const d = spellOf(sp); if (!d) return; state.spells.focus.push({ id: d.id || sp.slug, name: d.name_ko || d.name }); n++; rep.notes.push('집중 주문 ‘' + koName(d) + '’은(는) 재주에서 나오지 않아 직접 적은 주문으로 넣었습니다.'); }); }
      else if (e.kind === 'innate') { const mine = has('innate'); byEntry(e.id).forEach(sp => { if (!mine.has(sp.slug)) miss('선천 주문', sp.name, '주는 재주와 유산의 선택 칸에서 골라 주세요'); }); }
      else if (e.kind !== 'prepared' && e.kind !== 'spontaneous') byEntry(e.id).forEach(sp => miss('주문', sp.name, '의식과 물건 주문은 옮기지 않습니다'));
    });
    // 의식: 슬롯과 상관없이 아는 의식 목록으로 옮긴다(주문 탭 「의식」).
    state.rituals = [];
    spec.spells.filter(sp => sp.ritual).forEach(sp => {
      let d = null; try { d = PF2eSpell.getSpellLegacy(sp.slug); } catch (e) {}
      if (!d || !(d._doc && d._doc.system && d._doc.system.ritual)) { miss('의식', sp.name, 'Pathforge에 없는 의식'); return; }
      if (!state.rituals.includes(d.id)) { state.rituals.push(d.id); n++; }
    });
    rep.counts.spells = n;
  }

  async function apply(actor) {
    const spec = parse(actor);
    if (typeof _cleanSaveText === 'function') _cleanSaveText(spec);   // 받은 파일의 이름과 글도 저장본처럼 거른다(옮기는 동안 화면에 그려진다)
    if (typeof catalogsReady === 'function' && !catalogsReady()) throw new Error('자료를 불러오는 중입니다. 잠시 뒤에 다시 해 주세요.');
    const rep = { name: spec.name, level: spec.level, missing: [], notes: [], counts: {} };
    const miss = (kind, name, why) => rep.missing.push({ kind, name: String(name || ''), why: why || '' });
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const get = (fn, slug) => { try { return slug ? fn(slug) : null; } catch (e) { return null; } };

    const cls = get(PF2eClass.getClassLegacy, spec.cls && spec.cls.slug), anc = get(PF2eAnc.getAncestryLegacy, spec.ancestry && spec.ancestry.slug);
    if (!spec.cls || !spec.ancestry) throw new Error('혈통이나 클래스가 없는 캐릭터입니다. Foundry에서 먼저 골라 주세요.');
    if (!cls || !anc) throw new Error([!cls && ('클래스 ‘' + spec.cls.name + '’'), !anc && ('혈통 ‘' + spec.ancestry.name + '’')].filter(Boolean).join(', ') + '은(는) Pathforge가 다루는 책에 없어 가져올 수 없습니다.');
    const advBg = spec.background && PFAdventure.byName('backgrounds', spec.background.name);
    const bg = get(PF2eBg.getBackgroundLegacy, advBg ? advBg.system.slug : spec.background && spec.background.slug), her = get(PF2eAnc.getHeritageLegacy, spec.heritage && spec.heritage.slug);
    if (spec.background && !bg) miss('배경', spec.background.name, 'Pathforge에 없는 배경');
    if (spec.heritage && !her) miss('유산', spec.heritage.name, 'Pathforge에 없는 유산');

    // 만드는 동안에는 알림 창·중간 저장·소지 한계 검사를 막는다. 끝나면 되돌리고 한 번만 저장한다.
    const keep = { alert: root.alert, confirm: root.confirm, save: root.save, autoSaveNow: root.autoSaveNow, isOverloaded: root.isOverloaded };
    root.alert = function (m) { rep.notes.push(String(m).split('\n')[0]); }; root.confirm = function () { return true; };
    root.save = function () {}; if (keep.autoSaveNow) root.autoSaveNow = function () {};
    if (keep.isOverloaded) root.isOverloaded = function () { return false; };
    const before = JSON.parse(JSON.stringify(collectData()));
    try {
      try { closeModal(); } catch (e) {}
      _resetSheetForSwitch();
      setv('f-name', spec.name);
      commit('ancestry', anc);
      if (her) commit('heritage', her);
      if (bg) commit('background', bg, { type: 'background' });
      commit('class', cls);
      setv('f-level', String(spec.level)); onLevelChange();
      await sleep(30);

      // 서브클래스: 캐릭터가 가진 특성 가운데 이 클래스의 서브클래스와 식별값이 같은 것
      const subs = (typeof SUBCLASS_DB !== 'undefined') ? SUBCLASS_DB.filter(x => x.class_id === cls.id) : [];
      if (subs.length) {
        const have = new Set(spec.itemSlugs);
        const sub = subs.find(x => have.has(PFDoc.subclassSlug(x.id, x.class_id)) || have.has(x.slug) || have.has(x.id));
        if (sub) { try { pickDoctrine(sub.id); } catch (e) { rep.notes.push('서브클래스를 고르는 중 오류: ' + e.message); } }
        else rep.notes.push('서브클래스를 찾지 못했습니다. 빌더에서 골라 주세요.');
      }
      if (spec.deity) {
        let d = null; try { d = (typeof _getDeity === 'function') ? _getDeity(spec.deity.slug) : null; } catch (e) {}
        if (d) { try { selectDeity(d.id); } catch (e) { rep.notes.push('신격을 고르는 중 오류: ' + e.message); } } else miss('신격', spec.deity.name, 'Pathforge에 없는 신격');
      }
      const ans1 = (flag, ok) => { for (const k in spec.answers) { const v = spec.answers[k][flag]; if (v && ok.includes(v[0])) return v[0]; } return null; };
      const font = ans1('divineFont', ['heal', 'harm']); if (font) state.divineFont = font;
      const sanct = ans1('sanctification', ['holy', 'unholy']); if (sanct) state.sanctification = sanct;
      applyClassFeatures(); recalcAll();

      setBoosts(spec, rep); recalcAll();
      setClassSkills(spec); recalcAll();
      setFeats(spec, rep, miss); recalcAll();
      answerChoices(spec, rep, false); recalcAll();
      setSkills(spec, rep); recalcAll();
      answerChoices(spec, rep, true);      // 기술 등급이 올라야 열리는 선택(「확신」처럼 훈련된 기술만 고르는 것)까지
      setLores(spec, rep);
      state.languages = spec.languages.slice();
      setGear(spec, rep, miss);
      setFormulas(spec, rep, miss);
      applyClassFeatures(); recalcAll();
      setSpells(spec, rep, miss);
      try { renderWeapons(); } catch (e) {}
      await sleep(60);
      recalcAll();

      // 진행 상태: 경험치·영웅 점수·지금 HP
      setv('f-xp', spec.xp || '');
      setv('hero-points', String(spec.heroPoints)); try { if (typeof loadHeroPoints === 'function') loadHeroPoints(spec.heroPoints); } catch (e) {}
      const hpMax = int((el('hp-max') || {}).value || (el('hp-max') || {}).textContent);
      if (spec.hp != null && hpMax) setv('hp-cur', String(Math.max(0, Math.min(spec.hp, hpMax))));
      if (spec.hpTemp) setv('hp-temp', String(spec.hpTemp));

      // 저장본으로 한 번 되읽는다: 화면 전체가 "저장했다 다시 연 것"과 같은 상태가 된다
      const data = JSON.parse(JSON.stringify(collectData()));
      _resetSheetForSwitch(); loadData(data);
      try { if (typeof _rebuildAllUI === 'function') _rebuildAllUI(); } catch (e) {}
      recalcAll();                          // 캐릭터를 열 때와 같은 순서: 불러오기 → 화면 다시 그리기 → 다시 계산
      try { const st = el('spell-subtab-class'); if (st && st.style.display !== 'none' && typeof switchSpellSubtab === 'function') switchSpellSubtab('class'); } catch (e) {}   // 앞 캐릭터가 보던 주문 탭이 남지 않게
      await sleep(120);
      rep.unanswered = ((core() || {}).choices || []).filter(c => c.how == null && c.value == null).map(c => (c.itemName || c.item) + ' — ' + (c.prompt || c.flag));
      rep.data = data;
    } catch (e) {
      // 옮기다 멈추면 반쯤 만든 캐릭터가 남아 다음 저장 때 원래 캐릭터를 덮는다: 원래 캐릭터로 되돌린다
      try { closeModal(); } catch (e2) {}
      try { _resetSheetForSwitch(); loadData(before); if (typeof _rebuildAllUI === 'function') _rebuildAllUI(); recalcAll(); } catch (e2) { console.error('[가져오기 되돌리기]', e2); }
      throw e;
    } finally {
      root.alert = keep.alert; root.confirm = keep.confirm; root.save = keep.save;
      if (keep.autoSaveNow) root.autoSaveNow = keep.autoSaveNow;
      if (keep.isOverloaded) root.isOverloaded = keep.isOverloaded;
      try { closeModal(); } catch (e) {}
    }
    try { if (typeof save === 'function') save(); } catch (e) {}
    return rep;
  }

  // ═══ 3. 화면: 파일 고르기 → 확인 → 결과 창 ═══
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  function showReport(rep) {
    let ov = el('pfimport-modal');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'pfimport-modal';
      ov.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px;';
      ov.onclick = function (ev) { if (ev.target === ov) ov.remove(); };
      document.body.appendChild(ov);
    }
    const c = rep.counts || {}, groups = {};
    (rep.missing || []).forEach(m => (groups[m.kind] = groups[m.kind] || []).push(m));
    const sum = [['재주', c.feats], ['선택', c.choices], ['소지품', c.gear], ['주문', c.spells], ['지식', c.lores], ['제조법', c.formulas]].filter(x => x[1]).map(x => x[0] + ' ' + x[1]).join(', ');
    const sec = (title, rows) => rows.length ? '<div class="cl-entry"><div class="cl-entry-head"><span class="cl-ver">' + esc(title) + '</span></div><ul class="cl-items">' + rows.join('') + '</ul></div>' : '';
    const miss = Object.keys(groups).map(k => sec('옮기지 못한 ' + k + ' ' + groups[k].length, groups[k].map(m => '<li>' + esc(m.name) + (m.why ? ' <span style="color:var(--text2)">— ' + esc(m.why) + '</span>' : '') + '</li>'))).join('');
    const notes = sec('확인할 점', (rep.notes || []).filter((x, i, a) => a.indexOf(x) === i).map(x => '<li>' + esc(x) + '</li>'));
    const open = sec('아직 고르지 않은 선택 ' + (rep.unanswered || []).length, (rep.unanswered || []).map(x => '<li>' + esc(x) + '</li>'));
    const clean = !miss && !notes && !open;
    ov.innerHTML = '<div style="background:var(--bg2);border:1px solid var(--border);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.5);width:460px;max-width:100%;max-height:85vh;display:flex;flex-direction:column;overflow:hidden;">'
      + '<div class="cl-header"><span class="cl-title">Foundry에서 가져오기</span><button class="cl-close" aria-label="닫기" onclick="document.getElementById(\'pfimport-modal\').remove()">×</button></div>'
      + '<div class="cl-content"><div class="cl-info" style="text-align:left;"><div class="cl-info-thanks" style="margin-top:0;">‘' + esc(rep.name) + '’ ' + esc(rep.level) + '레벨을 가져왔습니다.</div>'
      + (sum ? '<div class="cl-info-row">' + esc(sum) + '</div>' : '') + (clean ? '<div class="cl-info-row">옮기지 못한 것이 없습니다.</div>' : '') + '</div>'
      + miss + open + notes + '</div></div>';
  }

  function pick() {
    try { if (typeof closeGearMenu === 'function') closeGearMenu(); } catch (e) {}
    if (typeof catalogsReady === 'function' && !catalogsReady()) { PFUI.notice('가져오기', '자료를 불러오는 중입니다. 잠시 뒤에 다시 눌러 주세요.'); return; }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.style.display = 'none';
    inp.onchange = function () {
      const f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      const rd = new FileReader();
      rd.onerror = function () { PFUI.notice('가져오기 실패', '파일을 읽지 못했습니다.'); };
      rd.onload = function () { let j = null; try { j = JSON.parse(String(rd.result)); } catch (e) { PFUI.notice('가져오기 실패', 'JSON 파일이 아닙니다. Foundry 캐릭터 시트의 Pathforge Importer에서 ‘Pathforge용 파일 받기’로 받은 파일을 골라 주세요.'); return; } run(j); };
      rd.readAsText(f);
    };
    document.body.appendChild(inp); inp.click();
  }
  async function run(json) {
    let spec; try { spec = parse(json); } catch (e) { PFUI.notice('가져오기 실패', e.message); return null; }
    const curName = ((el('f-name') || {}).value || '').trim();
    const has = !!(state.selectedClass || state.selectedAncestry);
    let clsKo = (spec.cls && spec.cls.name) || '';
    try { const c = spec.cls && PF2eClass.getClassLegacy(spec.cls.slug); if (c && c.name) clsKo = c.name; } catch (e) {}
    if (!await PFUI.confirm({ title: '캐릭터 가져오기', ok: '가져오기', danger: has, text: 'Foundry의 ‘' + spec.name + '’(' + spec.level + '레벨 ' + clsKo + ') 캐릭터를 가져옵니다.\n\n'
      + (has ? '지금 열려 있는 캐릭터' + (curName ? ' ‘' + curName + '’' : '') + '의 내용은 지워지고 이 캐릭터로 바뀝니다.\n남겨 두려면 취소하고 설정 메뉴에서 빈 캐릭터 칸으로 옮긴 뒤 다시 해 주세요.\n\n' : '') + '계속할까요?' })) return null;
    try { _showBootLoading('import'); } catch (e) {}
    // 옮기는 동안에는 저장과 받은 변경의 적용을 멈춘다(반쯤 옮긴 캐릭터가 올라가거나 덮이지 않게)
    const hold = on => { try { if (typeof CharSync !== 'undefined') CharSync.hold(on); } catch (e) {} };
    let rep = null;
    hold(true);
    try { rep = await apply(json); }
    catch (e) { hold(false); try { _hideBootLoading('import'); } catch (e2) {} PFUI.notice('가져오기 실패', e.message); return null; }
    hold(false);
    // 사용자가 바꾸겠다고 답한 것이므로, 내용이 크게 줄어도 저장한다
    try { if (typeof forceSaveNow === 'function' && typeof currentUser !== 'undefined' && currentUser) forceSaveNow(); } catch (e) {}
    try { _hideBootLoading('import'); } catch (e) {}
    showReport(rep);
    return rep;
  }

  root.PFImport = { parse, apply, pick, run, showReport };
})(typeof window !== 'undefined' ? window : globalThis);
