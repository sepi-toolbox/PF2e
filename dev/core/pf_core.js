/* core/pf_core.js — 계산 코어. derive(doc) → 시트에 찍을 모든 수치와 그 근거.
 *
 * 원칙
 *  - 화면(DOM)과 전역 state를 모른다. 입력은 캐릭터 문서(core/pf_doc.js)와 데이터 저장소(PF2eData)뿐이다.
 *  - 저장소에 든 원본 규칙(rules, subfeatures, 클래스·혈통·배경 기본값)을 그대로 해석한다. 재주별 하드코딩 없음.
 *  - 처리하지 못한 규칙은 버리지 않고 sheet.ledger 에 남긴다 (tools/build_ledger.mjs 가 전체 대장을 만든다).
 *  - 모든 수치는 { value, mods:[…] } 로 근거를 함께 낸다.
 *
 * 계산 순서 (PF2e 시스템의 준비 순서를 따른다)
 *  1) 아이템 모으기: 혈통·유산·배경·클래스·신격 → 클래스 특성(레벨까지) → 슬롯 재주 → 선택(ChoiceSet)·부여(GrantItem)
 *  2) 기본값: 능력치 증강, 혈통·배경·클래스 기본 숙련, 특성의 subfeatures
 *  3) 1차 규칙: RollOption, ActiveEffectLike, MartialProficiency, ActorTraits
 *  4) 기술 증가 반영 → 수치형 옵션
 *  5) 2차 규칙: FlatModifier, AdjustModifier, BaseSpeed, Sense, Strike …(수정치 풀에 등록)
 *  6) 수치 계산: HP, AC, 내성, 지각, 기술, 클래스 DC, 속도, 주문, 타격, 부피
 *  7) 3차 규칙: 저항·약점·면역
 */
(function (root) {
  'use strict';
  const isNode = typeof window === 'undefined';
  const PF = root.PF2eData || (isNode ? require('../cs_pf2e.js') : null);

  const ABILS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const SKILLS = { acrobatics: 'dex', arcana: 'int', athletics: 'str', crafting: 'int', deception: 'cha', diplomacy: 'cha', intimidation: 'cha', medicine: 'wis', nature: 'wis', occultism: 'int', performance: 'cha', religion: 'wis', society: 'int', stealth: 'dex', survival: 'wis', thievery: 'dex' };
  const SAVES = { fortitude: 'con', reflex: 'dex', will: 'wis' };
  const RANK_NAME = ['untrained', 'trained', 'expert', 'master', 'legendary'];
  const SIZES = ['tiny', 'sm', 'med', 'lg', 'huge', 'grg'];
  const SIZE_ALIAS = { tiny: 'tiny', small: 'sm', sm: 'sm', medium: 'med', med: 'med', large: 'lg', lg: 'lg', huge: 'huge', gargantuan: 'grg', grg: 'grg' };
  const PHYSICAL = new Set(['weapon', 'armor', 'shield', 'equipment', 'consumable', 'treasure', 'backpack', 'ammo', 'book', 'kit']);
  const PRECISE = new Set(['darkvision', 'low-light-vision', 'greater-darkvision', 'see-invisibility', 'truesight', 'echolocation', 'infrared-vision']);
  const AEL_PRIORITY = { multiply: 10, add: 20, subtract: 20, remove: 20, downgrade: 30, upgrade: 40, override: 50 };
  // 굴릴 때만 뜻이 있는 규칙(4등급): 계산값을 바꾸지 않으므로 시트 수치에는 넣지 않고 안내로만 쓴다.
  const ROLL_TIME = new Set(['Note', 'AdjustDegreeOfSuccess', 'RollTwice', 'SubstituteRoll', 'EphemeralEffect', 'CriticalSpecialization', 'MultipleAttackPenalty', 'DamageAlteration', 'RollNote']);
  // 시트 수치와 무관한 규칙(토큰 표시, 제작 목록 등)
  const NOT_SHEET = new Set(['TokenLight', 'TokenImage', 'TokenEffectIcon', 'TokenName', 'TokenMark', 'Aura', 'CraftingAbility', 'CraftingEntry', 'CraftingFormula', 'SpecialResource', 'SpecialStatistic', 'LoseHitPoints', 'TempHP', 'FastHealing', 'BattleForm', 'EffectSpinoff', 'WeaponPotency', 'Striking', 'FlatModifierActor', 'SpellTransformation', 'ItemTransformation', 'ActorTraits_']);

  // ─────────────────────────────── 작은 도구
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const sluggify = s => String(s == null ? '' : s).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9가-힣]+/g, '-').replace(/^-+|-+$/g, '');
  const camel = s => sluggify(s).replace(/-([a-z0-9])/g, (m, c) => c.toUpperCase());
  const num = v => (typeof v === 'number' && isFinite(v));
  function getPath(o, path) { let c = o; for (const k of String(path).split('.')) { if (c == null) return undefined; c = c[k]; } return c; }
  function setPath(o, path, v) { const ks = String(path).split('.'); let c = o; for (let i = 0; i < ks.length - 1; i++) { if (c[ks[i]] == null || typeof c[ks[i]] !== 'object') c[ks[i]] = {}; c = c[ks[i]]; } c[ks[ks.length - 1]] = v; }
  const median3 = (a, b, c) => [a, b, c].sort((x, y) => x - y)[1];
  const profBonus = (rank, level) => (rank > 0 ? level + 2 * rank : 0);

  // ─────────────────────────────── 표시 문구 (data/derived/rule_labels.json: "PF2E.…" 키 → 한글)
  let _labels = null;
  function setLabels(m) { _labels = m || {}; }
  // 본문에는 있지만 원본 규칙에 없는 효과를 보태는 규칙(data/derived/rule_supplements.json — 지금은 집중 주문 부여).
  //   항목의 원래 규칙 뒤에 이어 붙여 읽는다.
  let _supp = null; const _suppCache = new Map();
  let _suppDomains = null;
  function setSupplements(j) { _supp = (j && j.rules) || {}; _suppDomains = (j && j.domains) || {}; _suppCache.clear(); }
  function suppData() { if (_supp == null) { _supp = {}; _suppDomains = {}; if (isNode) { try { const j = require('../data/derived/rule_supplements.json'); _supp = j.rules || {}; _suppDomains = j.domains || {}; } catch (e) {} } } return _supp; }
  function domainSpell(domain, tier) { suppData(); const d = _suppDomains && _suppDomains[domain]; return (d && d[tier]) || null; }   // 영역의 초기·고급 영역 주문(slug)
  // 지금까지 고른 영역(영역 입문자·신의 영역 …의 답) — 「고급 영역」이 이 가운데서 고른다
  function ownedDomains(A) { const out = []; for (const c of A.choices) { const ch = c.rule && c.rule.choices; if (typeof ch === 'string' && /deities\.domains$/.test(ch) && c.value != null && !out.includes(c.value)) out.push(c.value); } return out; }
  // 보탠 규칙에만 쓰는 조건(원본 조건식으로 적을 수 없는 것). requiresAny: [{classAttack:'martial',min:1}, {repeat:true}] 가운데 하나라도 맞으면 된다
  function suppCond(A, inst, rule) {
    const rq = rule.requiresAny; if (!Array.isArray(rq)) return true;
    return rq.some(q => (q.classAttack && (((A.class && A.class.doc.system.attacks) || {})[q.classAttack] || 0) >= (q.min || 1)) || (q.repeat && A.items.some(i => i !== inst && i.slug === inst.slug)));
  }
  function rulesOf(d) {
    const own = (d && d.system && d.system.rules) || []; const sl = d && d.system && d.system.slug; const ex = sl && suppData()[sl];
    if (!ex) return own; let r = _suppCache.get(d); if (!r) { r = own.concat(ex); _suppCache.set(d, r); } return r;
  }
  // 하루 주문 슬롯 표와 주문 시전 항목 자료(data/derived/spell_slots.json). 브라우저에서는 클래스 어댑터가 넣어 준다.
  let _slots = null;
  function setSlots(j) { _slots = j || {}; }
  function slotData() { if (_slots == null) { _slots = {}; if (isNode) { try { _slots = require('../data/derived/spell_slots.json'); } catch (e) {} } } return _slots; }
  // 반환: { slots:{랭크:개수}, bonus:{랭크:덤 개수(0=캔트립)}, cantrips } — 덤은 slots·cantrips 에 이미 들어 있다. 표가 없는 클래스는 null
  function slotsFor(cls, level, sub) {
    const D = slotData(); const row = (D.rows || []).find(r => r.class === cls && r.level === level); if (!row) return null;
    const slots = {}, bonus = {}; for (let r = 1; r <= 10; r++) if (row['r' + r]) slots[r] = row['r' + r];
    let cantrips = row.cantrips;
    for (const b of (D.bonus || [])) {
      if (b.class !== cls || !sub || (b.slug !== sub && b.subclass !== sub)) continue;
      for (let r = 1; r <= b.max_rank; r++) if (slots[r]) { slots[r] += b.per_rank; bonus[r] = (bonus[r] || 0) + b.per_rank; }
      if (b.cantrips) { cantrips += b.cantrips; bonus[0] = (bonus[0] || 0) + b.cantrips; }   // 0 = 캔트립
    }
    return { slots, bonus, cantrips };
  }
  function L(key) {
    if (typeof key !== 'string' || !key.startsWith('PF2E.')) return key;
    if (_labels == null) { _labels = {}; if (isNode) { try { _labels = require('../data/derived/rule_labels.json').labels || {}; } catch (e) {} } }
    const e = _labels[key]; return e ? (e.ko || e.en || key) : key;
  }
  const cap = s => String(s).replace(/(^|-)([a-z])/g, (m, a, c) => c.toUpperCase());
  // 저장소의 묶음 이름(원본 폴더명) → Foundry 컴펜디엄 이름. Foundry로 내보낼 때도 그대로 쓰이는 주소가 된다.
  const FVTT_PACK = { feats: 'feats-srd', 'class-features': 'classfeatures', 'ancestry-features': 'ancestryfeatures', equipment: 'equipment-srd', spells: 'spells-srd', actions: 'actionspf2e', conditions: 'conditionitems' };
  const uuidOf = d => (d && d._pack && d._id) ? 'Compendium.pf2e.' + (FVTT_PACK[d._pack] || d._pack) + '.Item.' + d._id : null;

  // ─────────────────────────────── 참조 풀기
  function refItem(ref) {
    if (!ref || typeof ref !== 'string') return null;
    if (ref.startsWith('Compendium.')) return PF.getByUuid(ref);
    const m = /^([a-z]+):(.+)$/.exec(ref); if (m && PF.CATEGORIES.includes(m[1])) return PF.ref(m[1], m[2]);
    for (const c of ['feats', 'actions', 'deities', 'heritages', 'equipment', 'spells', 'effects']) { const d = PF.ref(c, ref); if (d) return d; }
    return null;
  }
  function actorRef(A, path) {
    if (path === 'level') return A.level;
    let m = /^abilities\.(\w+)\.mod$/.exec(path); if (m) return A.system.abilities[m[1]] ? A.system.abilities[m[1]].mod : undefined;
    if (path.startsWith('flags.system.')) return getPath(A.flags.pf2e, path.slice(13));
    if (path.startsWith('flags.pf2e.')) return getPath(A.flags.pf2e, path.slice(11));
    if (path.startsWith('system.')) return getPath(A.system, path.slice(7));
    if (path === 'class.slug') return A.B.class;
    if (path === 'attributes.hp.max') return A.system.attributes.hp.max;
    const v = getPath(A.system, path); return v;
  }
  function itemRef(inst, path) {
    if (!inst) return undefined;
    if (path === 'id' || path === '_id') return inst.id;
    if (path === 'slug') return inst.slug;
    if (path === 'name') return inst.doc.name_ko || inst.doc.name;
    if (path === 'level') return getPath(inst.sys, 'level.value') || 0;
    let m = /^flags\.(?:system|pf2e)\.rulesSelections\.(.+)$/.exec(path); if (m) return getPath(inst.sel, m[1]);
    m = /^flags\.(?:system|pf2e)\.itemGrants\.(\w+)\.id$/.exec(path); if (m) return inst.grants && inst.grants[m[1]] ? inst.grants[m[1]].id : undefined;
    if (path.startsWith('system.')) return getPath(inst.sys, path.slice(7));
    if (path === 'badge.value') return inst.badge;
    return getPath(inst.sys, path);
  }
  // "{item|…}" "{actor|…}" 채우기. 못 채운 것은 그대로 둔다(호출한 쪽이 '{' 로 판단).
  function inject(val, C) {
    if (typeof val !== 'string' || val.indexOf('{') === -1) return val;
    return val.replace(/\{(item|actor|weapon|armor)\|([^}]+)\}/g, (m, who, path) => {
      const v = who === 'actor' ? actorRef(C.A, path) : itemRef(who === 'item' ? C.inst : C[who], path);
      return (v == null || typeof v === 'object') ? m : String(v);
    });
  }
  function injectDeep(v, C) {
    if (typeof v === 'string') return inject(v, C);
    if (Array.isArray(v)) return v.map(x => injectDeep(x, C));
    if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = injectDeep(v[k], C); return o; }
    return v;
  }
  // 수식 → 숫자. 풀 수 없으면 NaN.
  function evalNum(val, C) {
    if (num(val)) return val;
    if (typeof val === 'boolean') return val ? 1 : 0;
    if (val && typeof val === 'object') {
      if (Array.isArray(val.brackets)) {
        let f = C.A.level;
        if (val.field) { const p = String(val.field).split('|'); const r = p[0] === 'actor' ? actorRef(C.A, p[1]) : itemRef(C.inst, p[1]); if (num(r)) f = r; else if (r != null && !isNaN(+r)) f = +r; }
        for (const b of val.brackets) { const s = b.start == null ? -Infinity : b.start, e = b.end == null ? Infinity : b.end; if (f >= s && f <= e) return evalNum(b.value, C); }
      }
      return NaN;
    }
    if (typeof val !== 'string') return NaN;
    let s = inject(val.trim(), C); if (s === '' || s.indexOf('{') !== -1) return NaN;
    s = s.replace(/@([a-zA-Z]+)\.([\w.]+(?:-[a-zA-Z][\w.]*)*)/g, (m, who, path) => {
      const v = who === 'actor' ? actorRef(C.A, path) : (who === 'item' ? itemRef(C.inst, path) : (C[who] ? itemRef(C[who], path) : undefined));
      if (num(v)) return '(' + v + ')'; if (v === true) return '1'; if (v === false) return '0';
      if (typeof v === 'string' && v !== '' && !isNaN(+v)) return '(' + (+v) + ')';
      return 'NaN';
    });
    const residue = s.replace(/\b(max|min|floor|ceil|abs|round|sign|clamp|ternary|gte|gt|lte|lt|eq|ne|match|when|NaN)\b/g, '').replace(/[0-9+\-*/%(),.\s?:<>=!&|]/g, '');
    if (residue.length) return NaN;
    try {
      const r = new Function('max', 'min', 'floor', 'ceil', 'abs', 'round', 'sign', 'clamp', 'ternary', 'gte', 'gt', 'lte', 'lt', 'eq', 'ne', 'match', 'when', 'return (' + s + ');')(
        Math.max, Math.min, Math.floor, Math.ceil, Math.abs, Math.round, Math.sign, median3, (c, a, b) => (c ? a : b),
        (a, b) => +(a >= b), (a, b) => +(a > b), (a, b) => +(a <= b), (a, b) => +(a < b), (a, b) => +(a === b), (a, b) => +(a !== b),
        (...xs) => { for (const x of xs) { if (x && typeof x === 'object') { if (x.c) return x.v; } else return x; } return NaN; }, (c, v) => ({ c: !!c, v }));
      return (typeof r === 'number' && isFinite(r)) ? r : (typeof r === 'boolean' ? +r : NaN);
    } catch (e) { return NaN; }
  }
  function test(A, predicate, C, extra) {
    if (!predicate || !predicate.length) return true;
    const p = injectDeep(predicate, C || { A });
    let opts = A.opts;
    if (extra && extra.size) { opts = new Set(A.opts); for (const o of extra) opts.add(o); }
    return PF.testPredicate(p, opts);
  }

  // ─────────────────────────────── 1) 아이템 모으기
  function newActor(doc) {
    const B = (doc && doc.build) || {}; const L = Math.max(1, Math.min(20, parseInt(B.level, 10) || 1));
    const rk = () => ({ rank: 0 });
    return { doc, B, level: L, items: [], opts: new Set(['self:type:character', 'self:level:' + L]), domOpts: {}, flags: { pf2e: {} },
      inv: { bulk: { encumberedAfterAddend: 0, maxAddend: 0 } },
      system: {
        abilities: Object.fromEntries(ABILS.map(a => [a, { mod: 0 }])),
        attributes: { ancestryhp: 0, classhp: 0, hp: { max: 0 }, dying: { max: 4, recoveryDC: 10 }, familiarAbilities: { value: 0 }, reach: { base: 5, manipulate: 5 },
          flanking: { canFlank: true, canGangUp: [], flankable: true, offGuardable: true }, handsFree: 2 },
        details: { level: { value: L }, languages: { value: [] }, deities: { primary: null }, keyability: { value: null },
          // 재주가 "내 혈통·클래스의 재주"를 고르게 할 때 보는 값. 입양 혈통·다재다능 유산은 그 재주·유산의 규칙이 채운다
          ancestry: { trait: null, adopted: null, versatile: null, countsAs: [] }, heritage: { trait: null }, class: { trait: null } },
        skills: Object.fromEntries(Object.keys(SKILLS).map(k => [k, rk()])),
        saves: { fortitude: rk(), reflex: rk(), will: rk() },
        perception: { rank: 0 },
        proficiencies: { attacks: { simple: rk(), martial: rk(), advanced: rk(), unarmed: rk() }, defenses: { unarmored: rk(), light: rk(), medium: rk(), heavy: rk() }, classDCs: {}, spellcasting: { rank: 0 }, aliases: {} },
        traits: { value: [], size: { value: 'med' } },
        resources: { focus: { max: 0, cap: 3 }, investiture: { max: 10 }, heroPoints: { max: 3 } },
        build: { languages: { max: 0, granted: [] } },
        movement: { speeds: { land: { value: 0 } }, terrain: { difficult: { ignored: [] } } },
        crafting: { entries: {} }, initiative: {},
      },
      synth: { mods: {}, adjust: {}, senses: [], strikes: [], dice: {}, strikeAdj: [], dexCaps: [], speeds: [], iwr: [], alters: [] },
      lores: [], toggles: [], actions: [], pending: [], choices: [],
      ledger: { applied: 0, rollTime: [], conditional: [], unsupported: [], unresolved: [], unanswered: [], gifts: [], notSheet: 0 } };
  }

  function itemOptions(A, inst) {
    const d = inst.doc, s = inst.slug;
    if (inst.type === 'feat') { const pre = d.system.category === 'classfeature' ? 'feature:' : 'feat:'; A.opts.add(pre + s); if (d.system.fvttSlug) A.opts.add(pre + d.system.fvttSlug); }   // fvttSlug: 같은 이름의 클래스 특성과 겹쳐 저장소 slug 를 달리한 재주의 원래 slug
    else if (inst.type === 'ancestry') { A.opts.add('ancestry:' + s); A.opts.add('self:ancestry:' + s); }
    else if (inst.type === 'heritage') { A.opts.add('heritage:' + s); A.opts.add('self:heritage:' + s); }
    else if (inst.type === 'background') { A.opts.add('background:' + s); }
    else if (inst.type === 'class') { A.opts.add('class:' + s); A.opts.add('self:class:' + s); }
    else if (inst.type === 'deity') {
      const sy = d.system; A.opts.add('deity'); A.opts.add('deity:primary:' + s); A.opts.add('self:deity:slug:' + s);
      for (const w of (sy.weapons || [])) A.opts.add('deity:primary:favored-weapon:' + w);
      for (const f of (sy.font || [])) A.opts.add('deity:primary:font:' + f);
      if (sy.sanctification && sy.sanctification.modal) for (const w of (sy.sanctification.what || [])) A.opts.add('deity:primary:sanctification:' + sy.sanctification.modal + ':' + w);
      for (const k of (sy.skill || [])) A.opts.add('deity:primary:skill:' + k);
    }
    else if (inst.type === 'condition') { A.opts.add('self:condition:' + s); if (inst.badge != null) A.opts.add('self:condition:' + s + ':' + inst.badge); }
  }

  function addItem(A, d, extra) {
    const slug = (d.system && d.system.slug) || sluggify(d.name);
    const inst = Object.assign({ id: 'i' + A.items.length + '-' + slug, doc: d, slug, type: d.type, sys: d.system, sel: {}, selDoc: {}, grants: {}, given: {}, level: 0 }, extra || {});
    if (PHYSICAL.has(d.type)) inst.sys = clone(Object.assign({}, d.system, { description: undefined }));
    A.items.push(inst);
    itemOptions(A, inst);
    const C = { A, inst };
    for (const rule of rulesOf(d)) {
      if (rule.key === 'ChoiceSet') resolveChoice(A, inst, rule, C);
      else if (rule.key === 'GrantItem') { if (tryGrant(A, inst, rule, C) === 'pending') A.pending.push({ inst, rule }); }
    }
    return inst;
  }

  // 상태 이상: 값이 있는 것은 더 큰 값이 남는다. 상태 이상이 다른 상태 이상을 부르는 것(과적 → 서투름)도 규칙 그대로.
  function addCondition(A, slug, value, source) {
    const d = PF.ref('conditions', slug); if (!d) { A.ledger.unresolved.push({ key: 'condition', ref: slug }); return null; }
    const valued = d.system.value && d.system.value.isValued; const v = valued ? Math.max(1, parseInt(value, 10) || d.system.value.value || 1) : null;
    const cur = A.items.find(i => i.type === 'condition' && i.slug === slug);
    if (cur) { if (valued && v > cur.badge) { A.opts.delete('self:condition:' + slug + ':' + cur.badge); cur.badge = v; A.opts.add('self:condition:' + slug + ':' + v); } return cur; }
    return addItem(A, d, { badge: v, grantedBy: source || null });
  }
  // 선택을 저장하는 키: 슬롯에 넣은 재주는 "슬롯:slug"(같은 재주를 두 번 골라도 따로), 나머지는 slug
  const choiceKey = inst => (inst.slot ? inst.slot + ':' + inst.slug : (inst.viaRule ? inst.grantedBy + '>' + inst.slug : inst.slug));
  function choiceOptions(A, inst, rule, C) {
    const ch = rule.choices;
    if (Array.isArray(ch)) return ch.filter(c => !c.predicate || test(A, c.predicate, C)).map(c => ({ value: c.value, label: c.label }));
    return null;   // 목록이 데이터 조건(filter)·설정 이름("weaponGroups")인 경우: 여기서는 펼치지 않는다 (optionsFor 가 펼친다)
  }
  // 답을 찾는 순서: 그 항목에 직접 준 답 → 앱의 전용 칸(서브클래스·신격·클래스 기술·배경 기술·옛 단일 선택) → 선택지가 하나뿐
  function resolveChoice(A, inst, rule, C) {
    if (rule.predicate && !test(A, rule.predicate, C)) return;
    if (!suppCond(A, inst, rule)) return;
    const flag = rule.flag || camel(rule.slug || inst.slug);
    const B = A.B; let v = inst.given[flag], how = v != null ? 'given' : null;
    const take = (val, h) => { if (v == null && val != null) { v = val; how = h; } };
    if (B.answers) take(B.answers[flag], 'app');
    const ch = rule.choices; const tags = [];
    if (ch && !Array.isArray(ch) && typeof ch === 'object') for (const f of (ch.filter || [])) { const m = typeof f === 'string' && /^item:tag:(.+)$/.exec(f); if (m) tags.push(m[1]); }
    if (v == null && tags.length && B.subclass && !inst.slot) { const sd = PF.ref('feats', B.subclass); const ot = (sd && sd.system.traits && sd.system.traits.otherTags) || []; if (tags.some(t => ot.includes(t))) take(B.subclass, 'app'); }
    if (v == null && ch && ch.itemType === 'deity' && B.deity) take(B.deity, 'app');
    const opts = choiceOptions(A, inst, rule, C);
    if (v == null && B.exemplar && opts && inst.slug === B.subclass) { const o = opts.find(x => (x.value && typeof x.value === 'object' ? x.value.slug : x.value) === B.exemplar); if (o) take(o.value, 'app'); }   // 빌더의 표본 칸
    const skillList = opts && opts.length && opts.every(o => SKILLS[o.value]);
    if (inst.type === 'class' && skillList) {
      // 직접 답한 그룹도 자리를 유지한다. 다른 클래스에서 남은 기술은 미선택으로 처리한다.
      const index = A._clsSkillIdx || 0;
      A._clsSkillIdx = index + 1;
      const allowed = id => opts.some(o => o.value === id);
      if (v != null && !allowed(v)) { v = null; how = null; }
      const skills = B.answers && B.answers.classSkills;
      if (Array.isArray(skills) && allowed(skills[index])) take(skills[index], 'app');
    }
    if (v == null && inst.type === 'background' && skillList && B.answers && opts.some(o => o.value === B.answers.backgroundSkill)) take(B.answers.backgroundSkill, 'app');
    if (v == null && inst.legacyChoice != null && !inst._legacyUsed) { const lv = legacyValue(A, inst, rule, inst.legacyChoice); if (lv != null) { inst._legacyUsed = true; take(lv, 'legacy'); } }
    if (v == null && opts && opts.length === 1) take(opts[0].value, 'single');
    A.choices.push({ inst, rule, flag, value: v == null ? null : v, how });
    if (v == null) { A.ledger.unanswered.push({ item: inst.slug, key: choiceKey(inst), flag, prompt: L(rule.prompt) || null, options: opts ? opts.map(o => o.value) : (typeof ch === 'string' ? ch : (tags.length ? 'tag:' + tags.join(',') : 'filter')) }); return; }
    inst.sel[flag] = v;
    let optVal = v;
    if (typeof v === 'string') {
      const itemBased = (ch && !Array.isArray(ch) && typeof ch === 'object') || v.startsWith('Compendium.') || (Array.isArray(ch) && ch.some(c => typeof c.value === 'string' && c.value.startsWith('Compendium.')));
      if (itemBased) { const sd = refItem(v); if (sd) { inst.selDoc[flag] = sd; optVal = sd.system.slug || sluggify(sd.name); } }
    }
    if (rule.rollOption && (typeof optVal === 'string' || typeof optVal === 'number')) A.opts.add(rule.rollOption + ':' + optVal);
  }

  function tryGrant(A, inst, rule, C) {
    const uuid = inject(rule.uuid, C);
    if (typeof uuid !== 'string') return 'done';
    if (uuid.indexOf('{') !== -1) return 'pending';
    if (rule.predicate && !test(A, rule.predicate, C)) return 'done';
    const d = refItem(uuid);
    if (!d) { A.ledger.unresolved.push({ item: inst.slug, key: 'GrantItem', ref: uuid }); return 'done'; }
    if (PHYSICAL.has(d.type)) { A.ledger.gifts.push({ item: inst.slug, gift: d.system.slug }); return 'done'; }   // 물건 선물: 소지품은 문서가 주인
    if (d.type === 'condition') { addCondition(A, d.system.slug, null, inst.slug); return 'done'; }
    if (rule.allowDuplicate === false && A.items.some(i => i.doc === d)) return 'done';
    if (d.system.slug === 'additional-lore' && inst.type === 'feat') inst.grantsAdditionalLore = true;
    const bc = A.B.choices || {}, gs = d.system.slug;
    const g = addItem(A, d, { grantedBy: inst.slug, viaRule: true, level: inst.level, given: Object.assign({}, bc[gs], bc[inst.slug + '>' + gs]), legacyChoice: bc[gs] ? bc[gs]._legacy : undefined });
    if (rule.flag) inst.grants[rule.flag] = g;
    return 'done';
  }

  function collect(A) {
    const B = A.B; const ch = B.choices || {};
    const top = (cat, slug, extra) => { if (!slug) return null; const d = PF.ref(cat, slug); if (!d) { A.ledger.unresolved.push({ key: cat, ref: slug }); return null; } return addItem(A, d, Object.assign({ given: ch[slug] || {} }, extra)); };
    A.ancestry = top('ancestries', B.ancestry); A.heritage = top('heritages', B.heritage); A.background = top('backgrounds', B.background);
    { const dt = A.system.details;
      if (A.ancestry) { dt.ancestry.trait = A.ancestry.slug; dt.ancestry.countsAs = [A.ancestry.slug]; }
      if (A.heritage) { const hs = A.heritage.slug, ht = (A.heritage.doc.system.traits && A.heritage.doc.system.traits.value) || []; dt.heritage.trait = ht.includes(hs) ? hs : null; }
      const cd = B.class && PF.ref('classes', B.class); if (cd) dt.class.trait = cd.system.slug; }
    A.deity = top('deities', B.deity);   // 신격을 먼저: 클래스 특성의 "신격 고르기"가 이미 있음을 보게
    A.class = top('classes', B.class);
    const sub = (owner) => {
      if (!owner) return;
      for (const it of Object.values(owner.doc.system.items || {}).slice().sort((x, y) => (x.level || 0) - (y.level || 0))) {
        if ((it.level || 0) > A.level) continue;
        const d = PF.getByUuid(it.uuid); if (!d) { A.ledger.unresolved.push({ item: owner.slug, key: 'items', ref: it.name }); continue; }
        if (A.items.some(i => i.doc === d)) continue;
        addItem(A, d, { level: it.level || 0, grantedBy: owner.slug, given: ch[d.system.slug] || {}, legacyChoice: ch[d.system.slug] ? ch[d.system.slug]._legacy : undefined });
      }
    };
    sub(A.ancestry); sub(A.class);
    sub(A.background);
    for (const f of (B.feats || []).slice().sort((a, b) => (a.level || 0) - (b.level || 0))) {
      if ((f.level || 0) > A.level) continue;
      const d = PF.ref('feats', f.slug); if (!d) { A.ledger.unresolved.push({ key: 'feat', ref: f.slug }); continue; }
      addItem(A, d, { level: f.level || 0, slot: f.slot, given: Object.assign({}, ch[f.slug], ch[f.slot + ':' + f.slug], f.choices), legacyChoice: f.choice });
    }
    // 다른 규칙이 채우는 값({actor|flags…})을 기다리던 부여
    for (let i = 0; i < 6 && A.pending.length; i++) {
      flagPass(A);
      const still = []; let moved = false;
      for (const p of A.pending.splice(0)) { if (tryGrant(A, p.inst, p.rule, { A, inst: p.inst }) === 'pending') still.push(p); else moved = true; }
      A.pending.push(...still);   // 새로 생긴 대기분은 tryGrant → addItem 이 이미 넣었다
      if (!moved) break;
    }
    for (const p of A.pending) A.ledger.unresolved.push({ item: p.inst.slug, key: 'GrantItem', ref: p.rule.uuid });
    // 상위 특성이 대체하는 하위 특성(무기 전설 ← 파이터 무기 숙달)은 규칙을 끈다
    for (const inst of A.items.slice()) { const sup = inst.type === 'feat' && inst.doc.system.subfeatures && inst.doc.system.subfeatures.suppressedFeatures; for (const u of (sup || [])) { const d = PF.getByUuid(u); for (const t of A.items) if (d && t.doc === d) t.suppressed = inst.slug; } }
    for (const k in ((A.doc.play && A.doc.play.conditions) || {})) { const v = A.doc.play.conditions[k]; if (v) addCondition(A, k, v === true ? null : v, 'play'); }
    for (const k of (A.autoConditions || [])) addCondition(A, k, null, 'auto');
    // 지금의 상황(대상이 무방비 등): 플레이어가 켠 것을 조건 판정에 넣는다. 열쇠는 '@' + 옵션.
    { const tg = (A.doc.play && A.doc.play.toggles) || {}; for (const k in tg) if (k.charAt(0) === '@' && tg[k]) A.opts.add(k.slice(1)); }
    // 소지품
    for (const it of ((A.doc.inventory && A.doc.inventory.items) || [])) {
      if (!it.slug) continue; const d = PF.ref('equipment', it.slug); if (!d) { A.ledger.unresolved.push({ key: 'equipment', ref: it.slug }); continue; }
      const inst = addItem(A, d, { inv: it, invIndex: A.doc.inventory.items.indexOf(it), qty: it.qty || 1, carry: it.carry || 'stowed', broken: !!it.broken });
      // 고유 마법 장비(연기 나는 검 등)는 문서에 룬이 이미 박혀 있다 — 시트에서 붙인 룬은 그 위에 얹는다(수치는 큰 쪽, 속성 룬은 합침)
      if (it.runes && inst.sys.runes) for (const k in it.runes) {
        const v = it.runes[k], b0 = inst.sys.runes[k]; if (v == null) continue;
        if (Array.isArray(v)) inst.sys.runes[k] = Array.isArray(b0) ? b0.concat(v.filter(x => b0.indexOf(x) < 0)) : v;
        else inst.sys.runes[k] = (typeof v === 'number' && typeof b0 === 'number') ? Math.max(b0, v) : v;
      }
    }
  }

  // flags.* 만 미리 계산 (부여 대상이 flags 에 들어 있는 경우)
  function flagPass(A) {
    A.flags.pf2e = {};
    for (const [inst, rule] of rulesByPriority(A, r => r.key === 'ActiveEffectLike' && typeof r.path === 'string' && r.path.startsWith('flags.'))) applyAEL(A, inst, rule, true);
  }
  function rulesByPriority(A, pick) {
    const out = [];
    A.items.forEach((inst, i) => { if (!ruleItemActive(inst)) return; rulesOf(inst.doc).forEach((rule, j) => { if (pick(rule)) out.push([inst, rule, rule.priority != null ? rule.priority : (rule.key === 'ActiveEffectLike' ? (AEL_PRIORITY[rule.mode] || 50) : 100), i * 1000 + j]); }); });
    return out.sort((a, b) => a[2] - b[2] || a[3] - b[3]);
  }
  // 소지품의 규칙은 착용·장비 중일 때만. (투자 필요 여부는 6단계에서 다룬다)
  function ruleItemActive(inst) {
    if (inst.suppressed) return false;
    if (!PHYSICAL.has(inst.type)) return true;
    return inst.carry === 'worn' || inst.carry === 'held';
  }

  // ─────────────────────────────── 2) 기본값
  function prepBase(A) {
    const B = A.B, S = A.system, bo = B.boosts || {};
    const anc = A.ancestry && A.ancestry.doc.system, bg = A.background && A.background.doc.system, cls = A.class && A.class.doc.system;
    // 능력치: 혈통 증강 → 혈통 결함 → 배경 → 클래스 → 레벨. +4 이상이면 반 단계.
    const boost = a => { const x = S.abilities[a]; if (x) x.mod += x.mod >= 4 ? 0.5 : 1; };
    const fixed = [], flaws = [];
    if (anc && !bo.ancestryAlt) { for (const v of Object.values(anc.boosts || {})) if (v.value && v.value.length === 1) fixed.push(v.value[0]); for (const v of Object.values(anc.flaws || {})) if (v.value && v.value.length === 1) flaws.push(v.value[0]); }
    fixed.concat(bo.ancestry || []).forEach(boost); flaws.forEach(a => { if (S.abilities[a]) S.abilities[a].mod -= 1; });
    (bo.background || []).forEach(boost);
    const key = bo.class || (cls && cls.keyAbility && cls.keyAbility.value && cls.keyAbility.value[0]) || (A.class && A.class.slug === 'psychic' ? 'int' : null);
    if (key) boost(key); S.details.keyability.value = key;
    for (const L of [1, 5, 10, 15, 20]) if (L <= A.level) ((bo.levels || {})[L] || []).forEach(boost);
    A.partial = {}; for (const a of ABILS) { const m = S.abilities[a].mod; A.partial[a] = m !== Math.trunc(m); S.abilities[a].mod = Math.trunc(m) || 0; }

    if (anc) {
      S.attributes.ancestryhp = anc.hp || 0; S.traits.size.value = anc.size || 'med'; S.movement.speeds.land.value = anc.speed || 25; S.attributes.reach.base = anc.reach || 5;
      { const ml = A.doc.manual && A.doc.manual.speeds && parseInt(A.doc.manual.speeds.land, 10); if (ml > 0) S.movement.speeds.land.value = ml; }   // 손으로 고친 기본 속도
      S.details.languages.value = ((anc.languages && anc.languages.value) || []).slice();
      S.traits.value = ((anc.traits && anc.traits.value) || []).slice();
      if (anc.vision === 'darkvision') A.synth.senses.push({ type: 'darkvision', source: A.ancestry.slug, ancestry: true });
      else if (anc.vision === 'lowLightVision' || anc.vision === 'low-light-vision') A.synth.senses.push({ type: 'low-light-vision', source: A.ancestry.slug, ancestry: true });
    }
    if (A.heritage) for (const t of ((A.heritage.doc.system.traits && A.heritage.doc.system.traits.value) || [])) if (!S.traits.value.includes(t)) S.traits.value.push(t);
    const train = (k, r) => { if (S.skills[k]) S.skills[k].rank = Math.max(S.skills[k].rank, r || 1); };
    if (bg) {
      for (const k of ((bg.trainedSkills && bg.trainedSkills.value) || [])) train(k);
      for (const nm of ((bg.trainedSkills && bg.trainedSkills.lore) || [])) A.lores.push({ slug: sluggify(nm), nameEn: nm, name: loreKo(nm), rank: 1, source: A.background.slug });
      if (B.answers && B.answers.backgroundSkill) train(B.answers.backgroundSkill);
      if (B.answers && B.answers.backgroundLore) A.lores.push({ slug: sluggify(B.answers.backgroundLore), name: B.answers.backgroundLore, rank: 1, source: A.background.slug });
    }
    if (cls) {
      S.attributes.classhp = cls.hp || 0;
      for (const k of ['simple', 'martial', 'advanced', 'unarmed']) S.proficiencies.attacks[k].rank = (cls.attacks && cls.attacks[k]) || 0;
      for (const k of ['unarmored', 'light', 'medium', 'heavy']) S.proficiencies.defenses[k].rank = (cls.defenses && cls.defenses[k]) || 0;
      S.perception.rank = cls.perception || 0;
      for (const k in SAVES) S.saves[k].rank = (cls.savingThrows && cls.savingThrows[k]) || 0;
      for (const k of ((cls.trainedSkills && cls.trainedSkills.value) || [])) train(k);
      S.proficiencies.classDCs[A.class.slug] = { rank: 1, attribute: key };
      S.proficiencies.spellcasting.rank = cls.spellcasting ? 1 : 0;
    }
    if (A.deity) {
      const ds = A.deity.doc.system; S.details.deities.primary = { skill: (ds.skill || [])[0] || null, weapons: (ds.weapons || []).slice() };
      // 클레릭처럼 신격의 기술을 받는 클래스 (규칙서 기준. 원본 데이터에는 이 자동화가 없다)
      if (A.items.some(i => i.type === 'feat' && i.doc.system.category === 'classfeature' && /^deity(-|$)/.test(i.slug))) { const k = (B.answers && B.answers.deitySkill) || (ds.skill || [])[0]; if (k) train(k); }
    }
    for (const k of ((B.skills && B.skills.training) || [])) train(k);
    for (const l of (B.lores || [])) if (l && l.name) A.lores.push({ slug: sluggify(l.name), name: l.name, rank: l.rank || 1, source: 'manual' });
    for (const l of (B.languages || [])) if (l && !S.details.languages.value.includes(l)) S.details.languages.value.push(l);

    // 재주·클래스 특성의 subfeatures: 숙련 등급 올리기, 감각, 언어
    for (const inst of A.items) {
      if (inst.type !== 'feat' || inst.suppressed) continue; const sf = inst.doc.system.subfeatures; if (!sf) continue;
      for (const k in (sf.proficiencies || {})) { const r = (sf.proficiencies[k] || {}).rank || 0; upgradeProf(A, k, r, inst); }
      for (const k in (sf.senses || {})) {
        const sp = sf.senses[k] || {}; let type = k;
        if (sp.special && sp.special.llv && sp.special.ancestry && A.synth.senses.some(x => x.ancestry && x.type === 'low-light-vision')) type = 'darkvision';   // 이미 저광 시야면 암시야로
        A.synth.senses.push({ type, acuity: sp.acuity, range: sp.range, source: inst.slug });
      }
      const lg = sf.languages; if (lg) { for (const l of (lg.granted || [])) if (!S.details.languages.value.includes(l)) S.details.languages.value.push(l); S.build.languages.max += lg.slots || 0; }
    }
  }
  function upgradeProf(A, key, rank, inst) {
    const P = A.system.proficiencies, S = A.system;
    const up = o => { o.rank = Math.max(o.rank || 0, rank); };
    if (P.attacks[key] && ['simple', 'martial', 'advanced', 'unarmed'].includes(key)) up(P.attacks[key]);
    else if (P.defenses[key]) up(P.defenses[key]);
    else if (S.saves[key]) up(S.saves[key]);
    else if (key === 'perception') up(S.perception);
    else if (key === 'spellcasting') up(P.spellcasting);
    else if (S.skills[key]) up(S.skills[key]);
    else { if (!P.classDCs[key]) P.classDCs[key] = { rank: 0 }; up(P.classDCs[key]); }
  }
  // 지식 이름: 주제(영문) → 한글. 사전은 data/creatures/_glossary.ko.json 의 lore (브라우저에서는 PF2eAnc 가 읽어 둔 것)
  let _loreMap = null;
  function loreKo(en) {
    const subj = String(en).replace(/\s+Lore$/i, '');
    try { if (root.PF2eAnc && root.PF2eAnc._glossary && root.PF2eAnc._glossary.loreKo) { const k = root.PF2eAnc._glossary.loreKo(en); if (k && k !== en) return k; } } catch (e) {}
    if (_loreMap == null) { _loreMap = {}; if (isNode) { try { _loreMap = require('../data/creatures/_glossary.ko.json').lore || {}; } catch (e) {} } }
    return _loreMap[subj] ? _loreMap[subj] + ' 지식' : en;
  }
  function loreLabel(A, slug, label) {
    if (typeof label === 'string' && label && !label.startsWith('PF2E.')) return label;
    const subj = typeof label === 'string' && label.startsWith('PF2E.SpecificLore.') ? label.slice(18) : slug.replace(/-lore$/, '').replace(/(^|-)([a-z])/g, (m, a, c) => (a ? ' ' : '') + c.toUpperCase());
    const anc = PF.ref('ancestries', sluggify(subj)); if (anc && anc.name_ko && anc.name_ko !== anc.name_en) return anc.name_ko + ' 지식';
    return loreKo(subj + ' Lore');
  }

  // ─────────────────────────────── 3) 규칙 적용
  function aelTarget(A, path) {
    if (path.startsWith('system.')) return [A.system, path.slice(7)];
    if (path.startsWith('flags.system.')) return [A.flags.pf2e, path.slice(13)];
    if (path.startsWith('flags.pf2e.')) return [A.flags.pf2e, path.slice(11)];
    if (path.startsWith('inventory.')) return [A.inv, path.slice(10)];
    return null;
  }
  // 객체 값 안의 수식 문자열("match(when(…))" 등)을 숫자로
  function evalDeep(v, C) {
    if (typeof v === 'string') { if (/[@(]/.test(v)) { const n = evalNum(v, C); return isNaN(n) ? v : n; } return v; }
    if (Array.isArray(v)) return v.map(x => evalDeep(x, C));
    if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = evalDeep(v[k], C); return o; }
    return v;
  }
  function applyAEL(A, inst, rule, quiet) {
    const C = { A, inst };
    if (rule.predicate && !test(A, rule.predicate, C)) return false;
    const path = inject(rule.path, C);
    if (typeof path !== 'string' || path.indexOf('{') !== -1) { if (!quiet) A.ledger.unresolved.push({ item: inst.slug, key: 'ActiveEffectLike', ref: rule.path }); return false; }
    const t = aelTarget(A, path); if (!t) { if (!quiet) A.ledger.unsupported.push({ item: inst.slug, key: 'ActiveEffectLike', why: '경로 ' + path }); return false; }
    let v = rule.value;
    if (typeof v === 'string') { const n = evalNum(v, C); v = isNaN(n) ? inject(v, C) : n; }
    if (typeof v === 'string' && /\{(item|actor)\|/.test(v)) return false;   // 아직 고르지 않은 선택을 가리키는 값: 글자 그대로 넣지 않는다 (고르지 않은 선택은 따로 적힌다)
    else if (v && typeof v === 'object' && Array.isArray(v.brackets)) v = evalNum(v, C);
    else if (v && typeof v === 'object') v = evalDeep(injectDeep(v, C), C);
    if (typeof v === 'number' && isNaN(v)) return false;
    const cur = getPath(t[0], t[1]); let out;
    switch (rule.mode) {
      case 'add': out = Array.isArray(cur) ? cur.concat([v]) : (num(v) ? (num(cur) ? cur : 0) + v : (cur == null ? v : cur)); break;
      case 'subtract': case 'remove': out = Array.isArray(cur) ? cur.filter(x => x !== v) : (num(cur) ? cur : 0) - (num(v) ? v : 0); break;
      case 'multiply': out = (num(cur) ? cur : 0) * (num(v) ? v : 1); break;
      case 'upgrade': out = (num(cur) && num(v)) ? Math.max(cur, v) : (cur == null ? v : cur); break;
      case 'downgrade': out = (num(cur) && num(v)) ? Math.min(cur, v) : (cur == null ? v : cur); break;
      default: out = v;
    }
    setPath(t[0], t[1], out);
    if (!quiet) A.ledger.applied++;
    return true;
  }

  function applyRollOption(A, inst, rule) {
    const C = { A, inst }; const option = inject(rule.option, C);
    if (typeof option !== 'string' || option.indexOf('{') !== -1) return;
    const dom = rule.domain && rule.domain !== 'all' ? rule.domain : null;
    const set = o => { if (dom) (A.domOpts[dom] = A.domOpts[dom] || new Set()).add(o); else A.opts.add(o); };
    const predOk = !rule.predicate || test(A, rule.predicate, C);
    const tg = (A.doc.play && A.doc.play.toggles) || {};
    if (rule.toggleable) {
      let subs = Array.isArray(rule.suboptions) ? rule.suboptions.filter(s => !s.predicate || test(A, s.predicate, C)) : [];
      const so = rule.suboptions; const flag = camel(option);
      const want = typeof tg[option] === 'string' ? tg[option] : (tg[option + ':sub'] || inst.given[flag] || null);
      const iname = inst.doc.name_ko || inst.doc.name;
      subs = subs.map(x => ({ value: x.value, label: typeof x.label === 'string' && x.label.indexOf('{item|name}') !== -1 ? iname : x.label }));
      if (so && !Array.isArray(so) && so.config === 'skills') {
        // 기술 목록(매일 고르는 임시 숙련 등): 조건은 기술 등급을 보는데, 이 시점엔 등급 옵션이 아직 없다 → 지금까지의 훈련과 예정된 증가로 미리 셈한다
        const tmp = new Set(A.opts), I = (A.B.skills && A.B.skills.increases) || {}, inc = {};
        for (const lv in I) if (+lv <= A.level && I[lv]) inc[I[lv]] = (inc[I[lv]] || 0) + 1;
        for (const k in SKILLS) { const r0 = (A.system.skills[k] && A.system.skills[k].rank) || 0; tmp.add('skill:' + k + ':rank:' + (inc[k] ? Math.max(r0, Math.min(4, (r0 >= 1 ? 1 : 0) + inc[k])) : r0)); }
        subs = Object.keys(SKILLS).map(k => ({ value: k, label: 'PF2E.Skill.' + cap(k) })).filter(x => x.value === want || !so.predicate || PF.testPredicate(JSON.parse(JSON.stringify(so.predicate).replace(/\{choice\|value\}/g, x.value)), tmp));
      }
      const on = rule.alwaysActive ? true : (tg[option] != null ? !!tg[option] : rule.value === true);
      const prev = rule.mergeable ? A.toggles.find(t => t.option === option && t.domain === (dom || 'all')) : null;   // 같은 스위치를 여러 재주가 나눠 쓰는 경우(주문형상 등)
      let sub = null; if (subs.length) { const hit = subs.find(s => s.value === want); sub = hit ? hit.value : ((so && !Array.isArray(so)) || (rule.mergeable && (want != null || (prev && prev.sub != null))) ? null : subs[0].value); if (sub != null) inst.sel[flag] = sub; }
      if (prev) { for (const x of subs) if (!prev.suboptions.some(y => y.value === x.value)) prev.suboptions.push({ value: x.value, label: x.label }); if (sub != null) prev.sub = sub; prev.available = prev.available || predOk; prev.on = prev.on || (on && predOk); }
      else A.toggles.push({ option, label: rule.label || null, item: inst.slug, itemName: iname, on: on && predOk, available: predOk, suboptions: subs.map(s => ({ value: s.value, label: s.label })), sub, always: !!rule.alwaysActive, daily: !!(so && !Array.isArray(so) && so.config), domain: dom || 'all', placement: rule.placement || null });   // daily: 목록을 설정에서 받는 것(기술 하나) = 매일 준비 때 다시 고르는 것
      if (on && predOk) { set(option); if (sub != null) set(option + ':' + sub); }
      return;
    }
    if (!predOk) return;
    if (rule.value != null && rule.value !== true && typeof rule.value !== 'boolean') { const n = evalNum(rule.value, C); if (!isNaN(n)) { set(option + ':' + n); return; } }
    if (rule.value === false) return;
    set(option);
  }

  function phaseApply(A) {
    A.flags.pf2e = {};
    const pick = r => r.key === 'RollOption' || r.key === 'ActorTraits' || r.key === 'MartialProficiency' || (r.key === 'ActiveEffectLike' && (!r.phase || r.phase === 'applyAEs'));
    for (const [inst, rule] of rulesByPriority(A, pick)) {
      const C = { A, inst };
      if (rule.key === 'RollOption') applyRollOption(A, inst, rule);
      else if (rule.key === 'ActiveEffectLike') applyAEL(A, inst, rule);
      else if (rule.key === 'ActorTraits') { if (!rule.predicate || test(A, rule.predicate, C)) { for (const t of (rule.add || [])) { const v = inject(t, C); if (typeof v === 'string' && v.indexOf('{') === -1 && !A.system.traits.value.includes(v)) A.system.traits.value.push(v); } A.ledger.applied++; } }
      else if (rule.key === 'MartialProficiency') {
        if (rule.predicate && !test(A, rule.predicate, C)) continue;
        const kind = rule.kind === 'defense' ? 'defenses' : 'attacks'; const slug = inject(rule.slug, C);
        if (typeof slug !== 'string' || slug.indexOf('{') !== -1) continue;   // 아직 답하지 않은 선택에 달린 숙련
        const val = rule.value != null ? evalNum(rule.value, C) : 1;
        const had = A.system.proficiencies[kind][slug];
        A.system.proficiencies[kind][slug] = { rank: Math.max((had && had.rank) || 0, 1, Math.min(4, isNaN(val) ? 1 : val)), definition: injectDeep(rule.definition || [], C), sameAs: rule.sameAs || null, maxRank: rule.maxRank ? RANK_NAME.indexOf(rule.maxRank) : 4, label: rule.label || slug, custom: true };
        A.ledger.applied++;
      }
    }
  }

  // 4) 기술 증가 + 수치형 옵션
  function settleSkills(A) {
    const S = A.system, inc = {}; const I = (A.B.skills && A.B.skills.increases) || {};
    for (const L in I) if (+L <= A.level && I[L]) inc[I[L]] = (inc[I[L]] || 0) + 1;
    for (const k in inc) { if (!S.skills[k]) continue; const base = S.skills[k].rank >= 1 ? 1 : 0; S.skills[k].rank = Math.max(S.skills[k].rank, Math.min(4, base + inc[k])); }
    // "같은 등급" 숙련과 신격 선호 무기
    const P = S.proficiencies;
    for (const kind of ['attacks', 'defenses']) for (const k in P[kind]) { const p = P[kind][k]; if (p && p.sameAs && P[kind][p.sameAs]) p.rank = Math.min(P[kind][p.sameAs].rank, p.maxRank == null ? 4 : p.maxRank); }
    for (const kind of ['attacks', 'defenses']) { const seen = {}; for (const k of Object.keys(P[kind])) { const p = P[kind][k]; if (!p || !p.custom || !p.definition) continue; const d = JSON.stringify(p.definition); const o = seen[d]; if (o == null) { seen[d] = k; continue; } if ((P[kind][o].rank || 0) >= (p.rank || 0)) delete P[kind][k]; else { delete P[kind][o]; seen[d] = k; } } }
    const fav = A.flags.pf2e.favoredWeaponRank; if (num(fav) && fav > 0 && S.details.deities.primary) for (const w of S.details.deities.primary.weapons) { const k = 'weapon-base-' + w; P.attacks[k] = { rank: Math.max((P.attacks[k] && P.attacks[k].rank) || 0, fav) }; }
  }
  function numericOptions(A) {
    const S = A.system, o = A.opts;
    o.add('perception:rank:' + S.perception.rank);
    for (const a of ABILS) o.add('attribute:' + a + ':mod:' + S.abilities[a].mod);
    for (const k in SKILLS) o.add('skill:' + k + ':rank:' + S.skills[k].rank);
    for (const k in SAVES) o.add('save:' + k + ':rank:' + S.saves[k].rank);
    for (const k in S.proficiencies.attacks) o.add('attack:' + k + ':rank:' + (S.proficiencies.attacks[k].rank || 0));
    for (const k in S.proficiencies.defenses) o.add('defense:' + k + ':rank:' + (S.proficiencies.defenses[k].rank || 0));
    for (const t of S.traits.value) o.add('self:trait:' + t);
    o.add('self:size:' + SIZES.indexOf(S.traits.size.value));
    // 착용 갑옷·방패
    const ar = A.armor = A.items.find(i => i.type === 'armor' && i.carry === 'worn') || null;
    if (ar) {
      const s = ar.sys; o.add('armor:id:' + ar.id); o.add('armor:slug:' + ar.slug); o.add('armor:category:' + s.category); if (s.group) o.add('armor:group:' + s.group); if (s.baseItem) o.add('armor:base:' + s.baseItem);
      for (const t of ((s.traits && s.traits.value) || [])) o.add('armor:trait:' + t);
      o.add('armor:rune:potency:' + ((s.runes && s.runes.potency) || 0)); o.add('armor:rune:resilient:' + ((s.runes && s.runes.resilient) || 0));
      if (s.category !== 'unarmored') o.add('self:armored');
      if (S.abilities.str.mod >= (s.strength == null ? -99 : s.strength)) o.add('armor:strength-requirement-met');
    }
    const sh = A.shield = A.items.find(i => i.type === 'shield' && i.carry === 'held') || null;
    if (sh) { o.add('self:shield:equipped'); o.add('shield:slug:' + sh.slug); if (A.doc.play && A.doc.play.shieldRaised) o.add('self:shield:raised'); }
    let held = 0; for (const i of A.items) if (i.carry === 'held') held += (i.inv && i.inv.hands) || 1;
    o.add('hands-free:' + Math.max(0, 2 - held));
  }

  // 5) 2차 규칙: 수정치 풀에 등록
  function selectors(rule, C) { const s = rule.selector != null ? rule.selector : rule.selectors; return (Array.isArray(s) ? s : [s]).filter(x => x != null).map(x => inject(x, C)); }
  function phaseBefore(A) {
    const pick = r => !(r.key === 'RollOption' || r.key === 'ActorTraits' || r.key === 'MartialProficiency' || r.key === 'ChoiceSet' || r.key === 'GrantItem' || (r.key === 'ActiveEffectLike' && (!r.phase || r.phase === 'applyAEs')));
    for (const [inst, rule] of rulesByPriority(A, pick)) {
      const C = { A, inst };
      switch (rule.key) {
        case 'FlatModifier': for (const sel of selectors(rule, C)) (A.synth.mods[sel] = A.synth.mods[sel] || []).push({ inst, rule }); break;
        case 'AdjustModifier': for (const sel of selectors(rule, C)) (A.synth.adjust[sel] = A.synth.adjust[sel] || []).push({ inst, rule }); break;
        case 'DamageDice': for (const sel of selectors(rule, C)) (A.synth.dice[sel] = A.synth.dice[sel] || []).push({ inst, rule }); break;
        case 'BaseSpeed': A.synth.speeds.push({ inst, rule }); break;
        case 'Sense': if (!rule.predicate || test(A, rule.predicate, C)) { A.synth.senses.push({ type: rule.selector, acuity: rule.acuity, range: num(rule.range) ? rule.range : (rule.range != null ? evalNum(rule.range, C) : undefined), source: inst.slug }); A.ledger.applied++; } else conditional(A, inst, rule, 'senses'); break;
        case 'CreatureSize': if (!rule.predicate || test(A, rule.predicate, C)) { const v = SIZE_ALIAS[String(inject(rule.value, C))]; if (v) { A.system.traits.size.value = v; A.ledger.applied++; } } else conditional(A, inst, rule, 'size'); break;
        case 'DexterityModifierCap': A.synth.dexCaps.push({ inst, rule }); break;
        case 'Strike': A.synth.strikes.push({ inst, rule }); break;
        case 'AdjustStrike': A.synth.strikeAdj.push({ inst, rule }); break;
        case 'ItemAlteration': A.synth.alters.push({ inst, rule }); break;
        case 'Resistance': case 'Weakness': case 'Immunity': A.synth.iwr.push({ inst, rule }); break;
        case 'ActiveEffectLike': if (rule.phase === 'beforeDerived') applyAEL(A, inst, rule); else A.synth.iwr.push({ inst, rule }); break;
        default:
          if (ROLL_TIME.has(rule.key)) A.ledger.rollTime.push({ item: inst.slug, key: rule.key, selector: rule.selector || null });
          else if (NOT_SHEET.has(rule.key)) A.ledger.notSheet++;
          else if (rule.key === 'FocusSpell' || rule.key === 'InnateSpell' || rule.key === 'ChoiceSetPatch') { /* 보탠 규칙: 주문 시전 단계에서 따로 읽는다 */ }
          else A.ledger.unsupported.push({ item: inst.slug, key: rule.key, why: '규칙 종류' });
      }
    }
  }
  function conditional(A, inst, rule, selector, extra) { A.ledger.conditional.push(Object.assign({ item: inst.slug, itemName: inst.doc.name_ko || inst.doc.name, key: rule.key, selector, predicate: rule.predicate || null }, extra)); }

  // ─────────────────────────────── 수정치 모으기·겹침 규칙
  function domainOpts(A, domains, extra) {
    let has = !!(extra && extra.length); for (const d of domains) if (A.domOpts[d]) { has = true; break; }
    if (!has) return A.opts;
    const s = new Set(A.opts); for (const d of domains) if (A.domOpts[d]) for (const o of A.domOpts[d]) s.add(o); if (extra) for (const o of extra) s.add(o); return s;
  }
  function modSlug(inst, rule) { return rule.slug || sluggify(typeof rule.label === 'string' && !rule.label.startsWith('PF2E.') ? rule.label : (inst.doc.name_en || inst.doc.name)); }
  // base = 수치 자체가 갖는 수정치(능력치·숙련·갑옷 등). 반환: { total, mods } — mods 는 켜진 것과 꺼진 것 모두.
  function calc(A, domains, base, o) {
    o = o || {}; const opts = domainOpts(A, domains, o.opts); const C0 = { A, weapon: o.weapon, armor: A.armor };
    const mods = base.map(m => Object.assign({ enabled: true, type: 'untyped' }, m)); const seen = new Set();
    for (const d of domains) for (const e of (A.synth.mods[d] || [])) {
      if (seen.has(e)) continue; seen.add(e);
      const r = e.rule, C = Object.assign({}, C0, { inst: e.inst });
      const ok = !r.predicate || PF.testPredicate(injectDeep(r.predicate, C), opts);
      let v = r.type === 'ability' && r.ability ? A.system.abilities[r.ability].mod : evalNum(r.value == null ? 0 : r.value, C);
      if (isNaN(v)) { if (ok) A.ledger.unresolved.push({ item: e.inst.slug, key: 'FlatModifier', ref: String(r.value) }); continue; }
      if (num(r.min)) v = Math.max(v, r.min); if (num(r.max)) v = Math.min(v, r.max);
      const m = { slug: modSlug(e.inst, r), label: e.inst.doc.name_ko || e.inst.doc.name, type: r.type || 'untyped', value: v, enabled: ok, source: e.inst.slug, damageType: r.damageType ? inject(r.damageType, C) : null, damageCategory: r.damageCategory || null, critical: r.critical == null ? null : r.critical };
      if (!ok) { m.why = 'predicate'; m.pred = r.predicate || null; if (!o.quiet) conditional(A, e.inst, r, d, { type: m.type, value: v }); }
      else if (!o.quiet) A.ledger.applied++;
      mods.push(m);
    }
    // AdjustModifier
    for (const d of domains) for (const e of (A.synth.adjust[d] || [])) {
      const r = e.rule, C = Object.assign({}, C0, { inst: e.inst }); const slug = r.slug ? inject(r.slug, C) : null; let applied = 0;
      for (const m of mods) {
        if (slug && m.slug !== slug) continue; if (!m.enabled && m.why === 'predicate') continue;
        const kind = m.value < 0 ? 'penalty' : 'bonus'; const mo = new Set(opts); mo.add(kind + ':type:' + m.type); mo.add(kind + ':slug:' + m.slug); mo.add(kind + ':value:' + m.value); mo.add('modifier:type:' + m.type);
        if (r.predicate && !PF.testPredicate(injectDeep(r.predicate, C), mo)) continue;
        if (r.maxApplications && applied >= r.maxApplications) break; applied++;
        if (r.suppress) { m.enabled = false; m.why = 'suppressed:' + e.inst.slug; continue; }
        const v = evalNum(r.value, C); if (isNaN(v)) continue;
        switch (r.mode) { case 'add': m.value += v; break; case 'subtract': m.value -= v; break; case 'multiply': m.value *= v; break; case 'upgrade': m.value = Math.max(m.value, v); break; case 'downgrade': m.value = Math.min(m.value, v); break; case 'override': m.value = v; break; }
        m.adjusted = e.inst.slug;
      }
    }
    // 겹침: 종류가 있는 보너스는 가장 큰 것, 페널티는 가장 작은 것만. 종류 없는 것은 모두.
    return { total: stackMods(mods), mods };
  }
  // 겹침 규칙만 따로: 켜진 수정치들에 적용하고 합을 돌려준다(mods 의 enabled/why 를 고친다).
  //   화면에서 "이 상황 보너스를 켜면 얼마가 되나"를 같은 규칙으로 다시 셈할 때도 이것을 쓴다.
  function stackMods(mods) {
    const best = {};
    for (const m of mods) { if (!m.enabled || m.type === 'untyped') continue; const k = m.type + (m.value < 0 ? '-' : '+') + (m.damageType || ''); const b = best[k]; if (!b || (m.value < 0 ? m.value < b.value : m.value > b.value)) best[k] = m; }
    for (const m of mods) { if (!m.enabled || m.type === 'untyped') continue; const k = m.type + (m.value < 0 ? '-' : '+') + (m.damageType || ''); if (best[k] !== m) { m.enabled = false; m.why = 'stacking'; } }
    let total = 0; for (const m of mods) if (m.enabled) total += m.value;
    return total;
  }
  const abilMod = (A, a, label) => ({ slug: a, label: label || a, type: 'ability', value: A.system.abilities[a].mod });
  const profMod = (A, rank) => ({ slug: 'proficiency', label: RANK_NAME[rank] || 'untrained', type: 'proficiency', value: profBonus(rank, A.level), rank });

  // ─────────────────────────────── 6) 수치 계산
  function alterItems(A) {
    for (const { inst, rule } of A.synth.alters) {
      const C = { A, inst };
      const targets = A.items.filter(t => {
        if (rule.itemId) { const id = inject(rule.itemId, C); return id === t.id || (id === 'xxxxxxFISTxxxxxx' && t.slug === 'fist'); }
        return rule.itemType ? (t.type === rule.itemType || (rule.itemType === 'weapon' && t.type === 'strike')) : false;
      });
      for (const t of targets) {
        if (!PHYSICAL.has(t.type) && t.type !== 'strike') { A.ledger.notSheet++; continue; }
        if (rule.predicate && !PF.testPredicate(injectDeep(rule.predicate, C), new Set([...A.opts, ...weaponOptions(A, t)]))) continue;
        const v = typeof rule.value === 'string' || (rule.value && rule.value.brackets) ? (isNaN(evalNum(rule.value, C)) ? inject(rule.value, C) : evalNum(rule.value, C)) : rule.value;
        const s = t.sys; const numAlter = (cur) => { switch (rule.mode) { case 'add': return cur + v; case 'subtract': return cur - v; case 'multiply': return cur * v; case 'upgrade': return Math.max(cur, v); case 'downgrade': return Math.min(cur, v); default: return v; } };
        switch (rule.property) {
          case 'ac-bonus': s.acBonus = numAlter(s.acBonus || 0); break;
          case 'check-penalty': s.checkPenalty = numAlter(s.checkPenalty || 0); break;
          case 'speed-penalty': s.speedPenalty = numAlter(s.speedPenalty || 0); break;
          case 'dex-cap': s.dexCap = numAlter(s.dexCap == null ? 99 : s.dexCap); break;
          case 'strength': s.strength = numAlter(s.strength || 0); break;
          case 'hardness': s.hardness = numAlter(s.hardness || 0); break;
          case 'hp-max': if (s.hp) s.hp.max = numAlter(s.hp.max || 0); break;
          case 'bulk': if (s.bulk) s.bulk.value = numAlter(s.bulk.value || 0); break;
          case 'category': s.category = v; break;
          case 'group': s.group = v; break;
          case 'damage-type': if (s.damage) s.damage.damageType = v; break;
          case 'damage-dice-number': if (s.damage) s.damage.dice = numAlter(s.damage.dice || 0); break;
          case 'damage-dice-faces': if (s.damage) { const F = [4, 6, 8, 10, 12]; let f = parseInt(String(s.damage.die).slice(1), 10); if (rule.mode === 'upgrade' && rule.value == null) f = F[Math.min(F.length - 1, F.indexOf(f) + 1)]; else if (rule.mode === 'downgrade' && rule.value == null) f = F[Math.max(0, F.indexOf(f) - 1)]; else if (num(v)) f = rule.mode === 'upgrade' ? Math.max(f, v) : (rule.mode === 'downgrade' ? Math.min(f, v) : v); s.damage.die = 'd' + f; } break;
          case 'traits': if (s.traits) { s.traits.value = s.traits.value || []; if (rule.mode === 'add' && typeof v === 'string' && !s.traits.value.includes(v)) s.traits.value.push(v); else if ((rule.mode === 'remove' || rule.mode === 'subtract') && typeof v === 'string') s.traits.value = s.traits.value.filter(x => x !== v); } break;
          case 'other-tags': if (s.traits) { s.traits.otherTags = s.traits.otherTags || []; if (typeof v === 'string' && !s.traits.otherTags.includes(v)) s.traits.otherTags.push(v); } break;
          case 'range-increment': if (num(s.range)) s.range = numAlter(s.range); break;
          default: A.ledger.notSheet++; continue;
        }
        A.ledger.applied++;
      }
    }
  }

  function derived(A) {
    const S = A.system, L = A.level, R = A.out = { stats: {}, skills: {}, saves: {}, lores: [], speeds: {}, strikes: [] };
    const stat = (domains, base, o) => calc(A, domains, base, o);
    // HP
    const hpm = stat(['hp'], []), hpl = stat(['hp-per-level'], []);
    const hp = S.attributes.ancestryhp + (S.attributes.classhp + S.abilities.con.mod) * L + hpm.total + hpl.total * L;
    S.attributes.hp.max = hp;
    R.stats.hp = { value: hp, mods: [{ slug: 'ancestry', label: '혈통', value: S.attributes.ancestryhp, enabled: true }, { slug: 'class', label: '클래스', value: S.attributes.classhp * L, enabled: true }, { slug: 'con', label: '건강', value: S.abilities.con.mod * L, enabled: true }].concat(hpm.mods, hpl.mods.map(m => Object.assign({}, m, { value: m.value * L }))) };
    // 지각·내성
    const pr = stat(['perception', 'wis-based', 'perception-check', 'check', 'all'], [abilMod(A, 'wis'), profMod(A, S.perception.rank)]);
    R.stats.perception = { value: pr.total, rank: S.perception.rank, mods: pr.mods };
    // 우선권을 지각으로 굴릴 때의 합계. "지각으로 굴릴 때만" 붙는 보너스(predicate: perception — 전장을 살피는 눈 등)가 켜지도록 굴림 옵션을 준다.
    const ini = stat(['perception', 'wis-based', 'perception-check', 'check', 'all', 'initiative', 'perception-initiative'], [abilMod(A, 'wis'), profMod(A, S.perception.rank)], { quiet: true, opts: ['perception'] });
    R.stats.initiative = { value: ini.total, rank: S.perception.rank, mods: ini.mods };
    // 입은 갑옷의 탄력 룬: 내성 굴림에 아이템 보너스
    const resil = (A.armor && A.armor.sys.runes && A.armor.sys.runes.resilient) || 0;
    const resilMod = resil ? [{ slug: 'resilient', label: '탄력 룬', type: 'item', value: resil, source: A.armor.slug }] : [];
    for (const k in SAVES) { const a = SAVES[k]; const r = stat([k, a + '-based', 'saving-throw', 'check', 'all'], [abilMod(A, a), profMod(A, S.saves[k].rank)].concat(resilMod)); R.saves[k] = { value: r.total, rank: S.saves[k].rank, mods: r.mods }; }
    // AC
    const ar = A.armor, as = ar && ar.sys; const cat = as ? as.category : 'unarmored';
    let dexCap = as && as.dexCap != null ? as.dexCap : null;
    for (const { inst, rule } of A.synth.dexCaps) { if (rule.predicate && !test(A, rule.predicate, { A, inst })) continue; const v = evalNum(rule.value, { A, inst }); if (!isNaN(v)) dexCap = dexCap == null ? v : Math.min(dexCap, v); }
    const dex = S.abilities.dex.mod, dexUse = dexCap == null ? dex : Math.min(dex, dexCap);
    const armorOpts = as ? ['item:type:armor', 'item:category:' + as.category, 'item:group:' + as.group, 'item:base:' + as.baseItem, 'item:slug:' + ar.slug].concat(((as.traits && as.traits.value) || []).map(t => 'item:trait:' + t)) : ['item:type:armor', 'item:category:unarmored'];
    const P = S.proficiencies.defenses; let acRank = (P[cat] && P[cat].rank) || 0;
    if (as) { for (const k of ['armor-group-' + as.group, 'armor-base-' + as.baseItem]) if (P[k]) acRank = Math.max(acRank, P[k].rank || 0); }
    for (const k in P) { const p = P[k]; if (p && p.definition && p.definition.length && PF.testPredicate(p.definition, new Set(armorOpts))) acRank = Math.max(acRank, p.rank || 0); }
    const acBase = [{ slug: 'base', label: '기본', value: 10, type: 'untyped' }, { slug: 'dex', label: 'dex', type: 'ability', value: dexUse, capped: dexCap != null && dex > dexCap }, profMod(A, acRank)];
    if (as && ((as.acBonus || 0) + ((as.runes && as.runes.potency) || 0))) acBase.push({ slug: 'armor', label: ar.doc.name_ko || ar.doc.name, type: 'item', value: (as.acBonus || 0) + ((as.runes && as.runes.potency) || 0), source: ar.slug });
    if (ar && ar.broken) { const pen = { light: -1, medium: -2, heavy: -3 }[cat] || 0; if (pen) acBase.push({ slug: 'broken-armor', label: '파손된 갑옷', type: 'status', value: pen, source: ar.slug }); }
    if (A.shield && !A.shield.broken && A.doc.play && A.doc.play.shieldRaised) acBase.push({ slug: 'raised-shield', label: A.shield.doc.name_ko || A.shield.doc.name, type: 'circumstance', value: A.shield.sys.acBonus || 0, source: A.shield.slug });
    const ac = stat(['ac', 'dex-based', 'all'], acBase);
    R.stats.ac = { value: ac.total, rank: acRank, mods: ac.mods, dexCap, armor: ar ? ar.slug : null };
    // 기술 (갑옷 판정 페널티: 근력 요구치를 채우면 없음. 소음 특성은 은신에 남음)
    const skillStat = (slug, a, rank, isLore) => {
      const base = [abilMod(A, a), profMod(A, rank)]; const ex = [];
      if (!isLore && (a === 'str' || a === 'dex') && as && (as.checkPenalty || 0) < 0 && as.strength != null) {
        const met = A.opts.has('armor:strength-requirement-met'), tr = (as.traits && as.traits.value) || []; let on;
        if (A.opts.has('armor:ignore-check-penalty')) on = false;
        else if (slug === 'acrobatics' || slug === 'athletics') on = !(met || tr.includes('flexible'));
        else if (slug === 'stealth' && tr.includes('noisy')) on = !(met && A.opts.has('armor:ignore-noisy-penalty'));
        else on = !met;
        base.push({ slug: 'armor-check-penalty', label: '갑옷 판정 페널티', type: 'untyped', value: as.checkPenalty, enabled: on, why: on ? undefined : 'strength', source: ar.slug });
      }
      ex.push('proficiency:' + RANK_NAME[rank], 'proficiency:rank:' + rank, 'check:statistic:' + slug, 'check:type:skill');
      const r = stat([slug, slug + '-check', a + '-based', a + '-skill-check', 'skill-check', 'check', 'all'], base, { opts: ex });
      return { value: r.total, rank, ability: a, mods: r.mods };
    };
    for (const k in SKILLS) R.skills[k] = skillStat(k, SKILLS[k], S.skills[k].rank, false);
    for (const k in S.skills) {   // 규칙이 만든 지식 기술 (system.skills.<slug> = { attribute, label, rank })
      if (SKILLS[k]) continue; const v = S.skills[k]; if (!v || typeof v !== 'object') continue;
      A.lores.push({ slug: k, name: loreLabel(A, k, v.label), nameEn: k, rank: v.rank || 1, ability: v.attribute || 'int', source: 'rule', fixedRank: true });
    }
    // 「추가 지식」 재주: 주제는 고른 값. 「○○ 지식」 혈통 재주가 부여했는데 원본에 지식 규칙이 빠진 경우(홉고블린 지식)는 그 재주 이름으로 만든다.
    for (const inst of A.items) {
      if (inst.slug !== 'additional-lore' || inst.suppressed) continue;
      const giver = inst.grantedBy && A.items.find(i => i.slug === inst.grantedBy && i.grantsAdditionalLore);
      if (giver && (giver.doc.system.rules || []).some(r => r.key === 'ActiveEffectLike' && /^system\.skills\.[^.]+$/.test(inject(String(r.path), { A, inst: giver }).replace(/\{[^}]*\}/g, 'x')))) continue;   // 그 재주가 직접 지식을 만든다
      const subject = inst.given.lore || inst.given.additionalLore || inst.legacyChoice || null;
      if (subject) A.lores.push({ slug: sluggify(subject), name: subject, scaling: true, source: inst.slug });
      else if (giver && /-lore$/.test(giver.slug)) A.lores.push({ slug: giver.slug, name: giver.doc.name_ko || giver.doc.name, nameEn: giver.doc.name_en || giver.doc.name, scaling: true, source: giver.slug, dataGap: true });
      else A.ledger.unanswered.push({ item: inst.slug, key: choiceKey(inst), flag: 'lore', prompt: '지식 주제', options: 'text', from: inst.grantedBy || inst.slot || null });
      if (!(giver && /-lore$/.test(giver.slug) && !subject)) A.choices.push({ inst, rule: { choices: null }, flag: 'lore', value: subject, how: subject ? (inst.given.lore != null || inst.given.additionalLore != null ? 'given' : 'legacy') : null, text: true, prompt: '지식 주제' });
    }
    for (const l of A.lores) {
      let rank = l.rank || 1; if (l.scaling) rank = L >= 15 ? 4 : (L >= 7 ? 3 : (L >= 3 ? 2 : 1));
      const aeRank = S.skills[l.slug] && S.skills[l.slug].rank; if (num(aeRank)) rank = Math.max(rank, aeRank);
      const st = skillStat(l.slug, l.ability || 'int', rank, true); R.lores.push(Object.assign({ slug: l.slug, name: l.name, nameEn: l.nameEn || null, source: l.source }, st));
    }
    // 클래스 DC
    if (A.class) { const key = S.details.keyability.value, cd = S.proficiencies.classDCs[A.class.slug] || { rank: 0 }; const r = stat([A.class.slug, 'class', 'class-dc', key + '-based', 'dc', 'all'], [{ slug: 'base', label: '기본', value: 10 }, abilMod(A, key), profMod(A, cd.rank)]); R.stats.classDC = { value: r.total, rank: cd.rank, ability: key, mods: r.mods }; }
    // 속도: 갑옷 속도 페널티는 근력 요구치를 채우면 5 줄어든다
    const spBase = [{ slug: 'base', label: '기본', value: S.movement.speeds.land.value }];
    if (as && (as.speedPenalty || 0) < 0) { const v = Math.min(0, as.speedPenalty + (A.opts.has('armor:strength-requirement-met') ? 5 : 0)); if (v) spBase.push({ slug: 'armor-speed-penalty', label: '갑옷 속도 페널티', type: 'untyped', value: v, source: ar.slug }); }
    const land = stat(['land-speed', 'all-speeds', 'speed'], spBase);
    R.speeds.land = { value: land.total, mods: land.mods }; S.movement.speeds.land.value = land.total;
    const orBonus = [];
    for (const { inst, rule } of A.synth.speeds) {
      const C = { A, inst }; if (rule.predicate && !test(A, rule.predicate, C)) { conditional(A, inst, rule, rule.selector + '-speed'); continue; }
      const v = evalNum(rule.value, C); if (isNaN(v)) continue; const sel = String(rule.selector).replace(/-speed$/, '');
      if (rule.orBonus) { orBonus.push({ inst, rule, v, sel }); continue; }   // 보탠 규칙: 그 속도가 이미 있으면 속도 대신 상태 보너스 — 다른 속도를 다 모은 뒤에 정한다
      if (!R.speeds[sel] || R.speeds[sel].base < v) R.speeds[sel] = { base: v, source: inst.slug, fromLand: /speeds\.land/.test(String(rule.value)) }; A.ledger.applied++;
    }
    const ms = (A.doc.manual && A.doc.manual.speeds) || {};
    for (const k in ms) { const v = parseInt(ms[k], 10) || 0; if (k !== 'land' && v > 0 && (!R.speeds[k] || R.speeds[k].base < v)) R.speeds[k] = { base: v, source: 'manual' }; }
    for (const x of orBonus) {
      if (R.speeds[x.sel]) R.speeds[x.sel].bonus = { slug: x.inst.slug, label: x.rule.label || x.inst.doc.name_ko || x.inst.doc.name, type: 'status', value: x.rule.orBonus, source: x.inst.slug };
      else R.speeds[x.sel] = { base: x.v, source: x.inst.slug, fromLand: /speeds\.land/.test(String(x.rule.value)) };
      A.ledger.applied++;
    }
    for (const k in R.speeds) { if (k === 'land') continue; const b0 = [{ slug: 'base', label: '기본', value: R.speeds[k].base }].concat(R.speeds[k].bonus ? [R.speeds[k].bonus] : []); if (R.speeds[k].fromLand) { const r = stat([k + '-speed'], b0, { quiet: true }); R.speeds[k].value = r.total; R.speeds[k].mods = r.mods.some(m => m.slug !== 'base' && m.enabled !== false) ? r.mods : []; continue; } /* 걷는 속도를 따라가는 속도: 걷는 속도에 든 보너스는 이미 들어 있다 — 그 속도만의 보너스만 더한다 */ const r = stat([k + '-speed', 'all-speeds', 'speed'], b0, { quiet: true }); R.speeds[k].value = r.total; R.speeds[k].mods = r.mods; }
    // 집중 주문: 재주·특성이 주는 것(보탠 규칙 FocusSpell) — 고르는 것은 답한 뒤에 들어온다
    R.grantedFocus = [];
    for (const inst of A.items) {
      if (inst.suppressed) continue;
      for (const rule of rulesOf(inst.doc)) {
        if (rule.key !== 'FocusSpell') continue; const C = { A, inst };
        if (rule.predicate && !test(A, rule.predicate, C)) continue;
        let u;
        if (rule.domain || rule.domainOf) {   // 영역 주문: 고른 영역의 초기·고급 주문 (domainOf = 다른 재주에서 고른 영역)
          let dm;
          if (rule.domainOf) { const src = A.items.find(x => !x.suppressed && x.slug === rule.domainOf.item && x.sel && x.sel[rule.domainOf.flag] != null); dm = src ? src.sel[rule.domainOf.flag] : null; }
          else dm = inject(rule.domain, C);
          if (typeof dm !== 'string' || dm.indexOf('{') !== -1) continue;
          const sl = domainSpell(dm, rule.tier || 'initial'); if (!sl) { A.ledger.unresolved.push({ item: inst.slug, key: 'FocusSpell', ref: 'domain:' + dm }); continue; }
          u = 'spells:' + sl;
        } else u = inject(rule.uuid, C);
        if (typeof u !== 'string' || u.indexOf('{') !== -1) continue;
        const d = refItem(u); if (!d) { A.ledger.unresolved.push({ item: inst.slug, key: 'FocusSpell', ref: u }); continue; }
        if (!R.grantedFocus.some(x => x.slug === d.system.slug)) R.grantedFocus.push({ slug: d.system.slug, name: d.name_ko || d.name, source: inst.slug, sourceName: inst.doc.name_ko || inst.doc.name, cantrip: ((d.system.traits && d.system.traits.value) || []).includes('cantrip') });
        A.ledger.applied++;
      }
    }
    // 선천 주문: 혈통 재주·유산이 주는 것(보탠 규칙 InnateSpell)
    R.grantedInnate = [];
    for (const inst of A.items) {
      if (inst.suppressed) continue;
      for (const rule of rulesOf(inst.doc)) {
        if (rule.key !== 'InnateSpell') continue; const C = { A, inst };
        if (rule.predicate && !test(A, rule.predicate, C)) continue;
        const u = inject(rule.uuid, C); if (typeof u !== 'string' || u.indexOf('{') !== -1) continue;   // 고르는 주문은 답한 뒤에 들어온다
        const d = refItem(u); if (!d || d.type !== 'spell') { A.ledger.unresolved.push({ item: inst.slug, key: 'InnateSpell', ref: u }); continue; }
        if (R.grantedInnate.some(x => x.source === inst.slug && x.slug === d.system.slug)) continue;   // 둘을 고르는 칸에서 같은 주문을 두 번 고른 경우
        let tr = rule.tradition ? inject(rule.tradition, C) : null; if (typeof tr === 'string' && tr.indexOf('{') !== -1) tr = null;
        // 기술 숙련에 따라 고양되는 것(「비전 감지」: 주문학 달인이면 3랭크, 전설이면 4랭크)
        let rk = rule.rank || null; if (rule.rankBySkill && S.skills[rule.rankBySkill.skill]) { const sr = S.skills[rule.rankBySkill.skill].rank || 0; for (const k in (rule.rankBySkill.at || {})) if (sr >= +k) rk = Math.max(rk || 0, rule.rankBySkill.at[k]); }
        R.grantedInnate.push({ slug: d.system.slug, name: d.name_ko || d.name, source: inst.slug, sourceName: inst.doc.name_ko || inst.doc.name, tradition: tr || null, rank: rk, uses: rule.uses || '1/day',
          cantrip: ((d.system.traits && d.system.traits.value) || []).includes('cantrip'), either: !!rule.either });
        A.ledger.applied++;
      }
    }
    const focusSlugs = new Set(R.grantedFocus.map(x => x.slug));
    for (const sp of ((A.B.spells && Array.isArray(A.B.spells.focus)) ? A.B.spells.focus : [])) { const k = sp && (sp.id || sp.slug || (typeof sp === 'string' ? sp : null)); if (k) focusSlugs.add(k); else focusSlugs.add('?' + focusSlugs.size); }
    // 주문 시전 항목: 클래스(슬롯) → 주문 시전 헌신 → 집중 주문만 쓰는 쪽. source 로 구분한다.
    R.casting = [];
    const CD = slotData(), own = sl => !!sl && A.items.some(i => i.slug === sl && !i.suppressed);
    const castEntry = (key, rank, extra) => {
      const base = [abilMod(A, key), profMod(A, rank)];
      const atk = stat(['spell-attack-roll', 'spell-attack', 'attack-roll', 'attack', key + '-based', 'check', 'all'], base, { quiet: true });
      const dc = stat(['spell-dc', key + '-based', 'dc', 'all'], [{ slug: 'base', label: '기본', value: 10 }].concat(base), extra.quiet ? { quiet: true } : undefined);
      delete extra.quiet;
      return Object.assign({ ability: key, rank, dc: dc.total, atk: atk.total, mods: dc.mods, slots: null, slotBonus: null, cantrips: null }, extra);
    };
    const clsTrad = A.class && A.class.doc.tradition && A.class.doc.tradition !== 'any' ? A.class.doc.tradition : null;
    if (S.proficiencies.spellcasting.rank > 0 && A.class && A.class.doc.casting) {
      const cst = A.B.casting || {};
      const sl = slotsFor(A.class.slug, A.level, A.B.subclass);
      // 주 능력치와 주문 능력치가 다른 클래스: 메이거스(주 능력치 근력·민첩, 주문은 지능 — 「Arcane Spellcasting (Magus)」 본문)
      R.casting.push(castEntry(A.class.slug === 'magus' ? 'int' : S.details.keyability.value, S.proficiencies.spellcasting.rank, { name: A.class.slug, source: 'class',
        tradition: ((CD.traditions || {})[A.B.subclass]) || cst.tradition || clsTrad || null, type: cst.type || A.class.doc.casting || null,
        slots: sl ? sl.slots : null, slotBonus: sl ? sl.bonus : null, cantrips: sl ? sl.cantrips : null }));
    }
    // 주문 시전 헌신: 헌신 재주가 캔트립 2개와 숙련, 기본·전문가·달인 주문 시전 재주가 레벨에 따라 슬롯을 준다
    for (const ar of (CD.archetypes || [])) {
      if (!own(ar.dedication) || (A.class && A.class.slug === ar.class)) continue;
      const AT = CD.archetype || { steps: [], cantrips: 2, prof: {} };
      const tiers = { basic: own(ar.basic), expert: own(ar.expert), master: own(ar.master) };
      const slots = {}; for (const st of AT.steps) if (tiers[st.tier] && A.level >= st.level) slots[st.rank] = 1;
      const bonus = {};
      if (own(ar.breadth)) { const rk = Object.keys(slots).map(Number).sort((a, b) => b - a).slice(2); for (const r of rk) { slots[r] += 1; bonus[r] = 1; } }
      const rank = Math.max(S.proficiencies.spellcasting.rank || 0, tiers.master ? (AT.prof.master || 3) : tiers.expert ? (AT.prof.expert || 2) : (AT.prof.dedication || 1));
      const given = A.items.find(i => i.grantedBy === ar.dedication && (CD.traditions || {})[i.slug]);
      R.casting.push(castEntry(ar.ability, rank, { name: ar.class, source: 'archetype', dedication: ar.dedication, tradition: ar.tradition || (given ? CD.traditions[given.slug] : null), type: ar.type,
        slots, slotBonus: bonus, cantrips: AT.cantrips || 2, quiet: R.casting.length > 0 }));
    }
    // 선천 주문: 따로 적히지 않으면 매력, 숙련 이상
    const innateN = R.grantedInnate.length + ((A.B.spells && Array.isArray(A.B.spells.innate)) ? A.B.spells.innate.length : 0);
    if (innateN) R.casting.push(castEntry('cha', Math.max(S.proficiencies.spellcasting.rank || 0, 1), { name: 'innate', source: 'innate', tradition: null, type: 'innate', quiet: R.casting.length > 0 }));
    // 집중 주문만 쓰는 쪽(챔피언·레인저·몽크와 그 헌신 등): 집중 주문이 있으면 숙련 이상으로 친다
    if (focusSlugs.size || S.proficiencies.spellcasting.rank > 0) {
      for (const f of (CD.focus || [])) {
        if (!(f.class ? (A.class && A.class.slug === f.class) : own(f.item))) continue;
        if (!focusSlugs.size && f.item) continue;
        if (R.casting.some(c => c.source !== 'innate' && c.ability === f.ability && (c.source === 'focus' || !f.tradition || c.tradition === f.tradition))) continue;
        // 전통을 플레이어가 정하는 집중 주문(몽크의 기 주문: 신성 또는 오컬트)은 그 답을 쓴다
        const picked = f.tradition ? null : (A.items.find(i => i.sel && i.sel.focusTradition) || { sel: {} }).sel.focusTradition;
        R.casting.push(castEntry(f.ability, Math.max(S.proficiencies.spellcasting.rank || 0, 1), { name: f.class || f.item, source: 'focus', tradition: f.tradition || picked || null, type: 'focus', quiet: R.casting.length > 0 }));
      }
    }
    strikes(A, R);
    // 부피
    let bulkT = 0, light = 0;
    for (const i of A.items) {
      if (!PHYSICAL.has(i.type)) continue; const iv = i.inv || {}; if (iv.noBulk) continue;   // 부피를 없애 주는 가방 안
      let b = i.sys.bulk && i.sys.bulk.value; if (!num(b)) b = 0; if (i.type === 'armor' && i.carry !== 'worn' && b >= 1) b += 1;
      if (num(iv.bulkOverride)) b = iv.bulkOverride;   // 손으로 고친 부피
      const q = i.qty || 1; if (b >= 1) bulkT += b * q; else if (b > 0) light += q;
    }
    // 원본에 없는(손으로 만든) 물건: 문서에 적힌 부피를 쓴다. 0.1 = 가벼움(L)
    for (const it of ((A.doc.inventory && A.doc.inventory.items) || [])) { if (it.slug || it.noBulk) continue; const b = parseFloat(it.bulk) || 0, q = it.qty || 1; if (b >= 1) bulkT += Math.floor(b) * q; else if (b > 0) light += q; }
    const m = (A.doc.inventory && A.doc.inventory.money) || {}; bulkT += Math.floor(((m.pp || 0) + (m.gp || 0) + (m.sp || 0) + (m.cp || 0)) / 1000);
    bulkT += Math.floor(light / 10); light = light % 10;
    const str = S.abilities.str.mod; R.bulk = { value: bulkT, light, enc: 5 + str + (A.inv.bulk.encumberedAfterAddend || 0), max: 10 + str + (A.inv.bulk.maxAddend || 0) };
    // 감각: 암시야가 있으면 저광 시야는 뺀다. 같은 감각은 더 좋은 쪽.
    const sn = {}; for (const s of A.synth.senses) { const t = s.type === 'lowLightVision' ? 'low-light-vision' : s.type; const c = sn[t]; if (!c || (s.range || 0) > (c.range || 0) || (c.acuity !== 'precise' && s.acuity === 'precise')) sn[t] = { type: t, acuity: s.acuity || (PRECISE.has(t) ? 'precise' : 'imprecise'), range: s.range || null, source: s.source }; }
    R.senses = Object.values(sn);
    // 집중 점수: 캔트립이 아닌 집중 주문 수만큼, 최대 3
    let fs = 0; const seenF = new Set();
    for (const sp of ((A.B.spells && Array.isArray(A.B.spells.focus)) ? A.B.spells.focus : [])) { const k = sp.id || sp.slug || sp; const d = PF.ref('spells', k); if (d) seenF.add(d.system.slug); if (!d || !((d.system.traits && d.system.traits.value) || []).includes('cantrip')) fs++; }
    for (const g of (R.grantedFocus || [])) if (!seenF.has(g.slug) && !g.cantrip) fs++;
    R.focus = { max: Math.min(S.resources.focus.cap || 3, (S.resources.focus.max || 0) + fs) };
  }

  // ─────────────────────────────── 타격
  function weaponOptions(A, w) {
    const s = w.sys || {}, o = ['item:id:' + w.id, 'item:slug:' + w.slug, 'item:type:' + (w.type === 'strike' ? 'weapon' : w.type)];
    if (s.category) o.push('item:category:' + s.category); if (s.group) o.push('item:group:' + s.group); if (s.baseItem) o.push('item:base:' + s.baseItem);
    for (const t of ((s.traits && s.traits.value) || [])) o.push('item:trait:' + t);
    for (const t of ((s.traits && s.traits.otherTags) || [])) o.push('item:tag:' + t);
    if (w.type === 'weapon' || w.type === 'strike') {
      const ranged = s.range != null && s.range !== 0 && s.range !== ''; o.push(ranged ? 'item:ranged' : 'item:melee');
      if (s.damage) { o.push('item:damage:type:' + s.damage.damageType); if (['bludgeoning', 'piercing', 'slashing'].includes(s.damage.damageType)) o.push('item:damage:category:physical'); o.push('item:damage:die:faces:' + parseInt(String(s.damage.die || 'd0').slice(1), 10)); }
      o.push('item:hands-held:' + ((w.inv && w.inv.hands) || (w.type === 'strike' ? 1 : (w.carry === 'held' ? 1 : 0))));
      if (s.runes) { o.push('item:rune:potency:' + (s.runes.potency || 0)); o.push('item:rune:striking:' + (s.runes.striking || 0)); if ((s.runes.potency || 0) > 0 || (s.runes.striking || 0) > 0) o.push('item:magical'); }
      if (((s.traits && s.traits.value) || []).some(t => /^thrown/.test(t))) o.push('item:thrown');
    }
    o.push('item:level:' + ((s.level && s.level.value) || 0));
    return o;
  }
  function weaponRank(A, w, wo) {
    const P = A.system.proficiencies.attacks, s = w.sys; let r = (P[s.category] && P[s.category].rank) || 0;
    for (const k of ['weapon-group-' + s.group, 'weapon-base-' + s.baseItem]) if (P[k]) r = Math.max(r, P[k].rank || 0);
    const set = new Set(wo); for (const k in P) { const p = P[k]; if (p && p.definition && p.definition.length && PF.testPredicate(p.definition, set)) r = Math.max(r, p.rank || 0); }
    return r;
  }
  function strikes(A, R) {
    const S = A.system, list = [];
    // 기본 맨손 공격. Strike 규칙에 fist:true 가 있으면 "주먹"으로 바뀐다.
    const fistRule = A.synth.strikes.find(x => x.rule.fist && (!x.rule.predicate || test(A, x.rule.predicate, { A, inst: x.inst })));
    const fist = { id: 'xxxxxxFISTxxxxxx', slug: fistRule ? 'fist' : 'basic-unarmed', type: 'strike', doc: { name: 'Fist', name_ko: '주먹' }, carry: 'held', builtin: true,
      sys: { category: 'unarmed', group: 'brawling', baseItem: 'fist', damage: { dice: 1, die: 'd4', damageType: 'bludgeoning' }, traits: { value: ['agile', 'finesse', 'nonlethal', 'unarmed'], otherTags: [] }, range: null, runes: { potency: 0, striking: 0 }, bonus: { value: 0 }, level: { value: 0 } } };
    list.push(fist);
    for (const { inst, rule } of A.synth.strikes) {
      if (rule.fist) continue; const C = { A, inst };
      if (rule.predicate && !test(A, rule.predicate, C)) { conditional(A, inst, rule, 'strike'); continue; }
      const slug = rule.slug ? inject(rule.slug, C) : sluggify(String(rule.label || inst.slug).replace(/^PF2E\.(Weapon\.Base\.|BattleForm\.Attack\.|Strike\.)?/, '').replace(/\.Label$/, ''));
      const dm = (rule.damage && rule.damage.base) || {};
      const lab = typeof rule.label === 'string' ? inject(rule.label, C) : null, labKo = lab ? L(lab) : null;   // 「발톱」「턱」 같은 공격 이름
      const nmKo = (labKo && !/^PF2E\./.test(labKo)) ? labKo : (inst.doc.name_ko || inst.doc.name), le = lab && _labels && _labels[lab];
      list.push({ id: inst.id + '-' + slug, slug, type: 'strike', doc: { name: (le && le.en) || (lab && !/^PF2E\./.test(lab) ? lab : inst.doc.name_en || inst.doc.name), name_ko: nmKo }, carry: 'held', fromRule: inst.slug,
        sys: { category: rule.category || 'unarmed', group: rule.group || 'brawling', baseItem: rule.baseType || null, damage: { dice: dm.dice || 1, die: dm.die || 'd4', damageType: dm.damageType || 'bludgeoning', modifier: dm.modifier || 0 }, traits: { value: (rule.traits || []).slice(), otherTags: (rule.otherTags || []).slice() }, range: rule.range && rule.range.increment ? rule.range.increment : (num(rule.range) ? rule.range : null), runes: { potency: 0, striking: 0 }, bonus: { value: 0 }, level: { value: 0 } } });
      A.ledger.applied++;
    }
    // 핸드랩에 새긴 룬은 모든 비무장 공격에 붙는다
    const wraps = A.items.filter(i => i.type === 'weapon' && ((i.sys.traits && i.sys.traits.otherTags) || []).includes('handwraps-of-mighty-blows') && i.carry === 'held' && !i.broken && i.sys.runes).sort((a, b) => (b.sys.runes.potency || 0) - (a.sys.runes.potency || 0) || (b.sys.runes.striking || 0) - (a.sys.runes.striking || 0))[0];
    if (wraps) for (const x of list) if (x.sys.category === 'unarmed') { x.sys.runes = Object.assign({}, x.sys.runes, { potency: wraps.sys.runes.potency || 0, striking: wraps.sys.runes.striking || 0 }); x.wraps = wraps.invIndex; }
    for (const i of A.items) if (i.type === 'weapon') list.push(i);
    A.items.push(...list.filter(x => x.type === 'strike'));   // ItemAlteration 이 닿게
    alterItems(A);
    for (const w of list) {
      const s = w.sys, tr = (s.traits && s.traits.value) || [], wo = weaponOptions(A, w), ranged = wo.includes('item:ranged');
      const rank = weaponRank(A, w, wo); wo.push('item:proficiency:rank:' + rank);
      for (const { inst, rule } of A.synth.strikeAdj) { if (rule.property !== 'traits' && rule.property !== 'weapon-traits') continue; const C = { A, inst }; if (rule.predicate && !test(A, rule.predicate, C, new Set(wo))) continue; if (rule.definition && !PF.testPredicate(injectDeep(rule.definition, C), new Set(wo))) continue; const v = inject(rule.value, C); if (rule.mode === 'add' && typeof v === 'string' && v.indexOf('{') === -1 && !tr.includes(v)) { tr.push(v); wo.push('item:trait:' + v); } }
      const str = S.abilities.str.mod, dex = S.abilities.dex.mod;
      const ab = ranged ? 'dex' : (tr.includes('finesse') && dex > str ? 'dex' : 'str');
      const uw = s.category === 'unarmed' ? 'unarmed' : 'weapon', mr = ranged ? 'ranged' : 'melee';
      const dom = []; if (s.baseItem) dom.push(s.baseItem + '-base-attack-roll'); if (s.group) dom.push(s.group + '-group-attack-roll');
      for (const t of ((s.traits && s.traits.otherTags) || [])) dom.push(t + '-tag-attack-roll');
      dom.push(uw + '-attack-roll', mr + '-attack-roll', mr + '-strike-attack-roll', 'strike-attack-roll', 'attack-roll', 'attack', 'check', 'all', w.id + '-attack', w.slug + '-attack', ab + '-attack', ab + '-based', RANK_NAME[rank] + '-attack');
      const base = [abilMod(A, ab), profMod(A, rank)];
      const pot = Math.max((s.runes && s.runes.potency) || 0, (s.bonus && s.bonus.value) || 0); if (pot) base.push({ slug: 'weapon-potency', label: '무기 보너스', type: 'item', value: pot });
      const at = calc(A, dom, base, { opts: wo, weapon: w, quiet: w.builtin });
      // 피해: 주사위 + (근력 등) 수정치. 조건 없이 늘 붙는 것만 식에 넣는다.
      const ddom = [w.id + '-damage', w.slug + '-damage', 'strike-damage', 'damage', mr + '-strike-damage', mr + '-damage', uw + '-damage', ab + '-damage', RANK_NAME[rank] + '-damage'];
      if (s.baseItem) ddom.push(s.baseItem + '-base-type-damage', s.baseItem + '-base-damage'); if (s.group) ddom.push(s.group + '-weapon-group-damage', s.group + '-group-damage');
      for (const t of tr) ddom.push(t + '-trait-damage');
      const dbase = []; const thrown = tr.some(t => /^thrown/.test(t));
      if (!ranged || thrown) dbase.push({ slug: 'str', label: 'str', type: 'ability', value: str });
      else if (tr.includes('propulsive')) dbase.push({ slug: 'str', label: 'str', type: 'ability', value: str < 0 ? str : Math.floor(str / 2) });
      if (s.damage && num(s.damage.modifier) && s.damage.modifier) dbase.push({ slug: 'base-modifier', label: '기본', value: s.damage.modifier });
      if (s.bonusDamage && s.bonusDamage.value) dbase.push({ slug: 'bonus', label: '추가 피해', value: s.bonusDamage.value });
      if (s.splashDamage && s.splashDamage.value) dbase.push({ slug: 'splash', label: '튐', value: s.splashDamage.value, damageCategory: 'splash' });
      const dm = calc(A, ddom, dbase, { opts: wo, weapon: w, quiet: true });
      let dice = (s.damage && s.damage.dice) || 0; let die = (s.damage && s.damage.die) || ''; if (s.runes && s.runes.striking) dice += s.runes.striking;
      // 양손 특성: 두 손으로 들면 주사위가 커진다
      const th = tr.map(t => /^two-hand-(d\d+)$/.exec(t)).find(Boolean); if (th && w.inv && w.inv.hands === 2) die = th[1];
      // DamageDice: 조건 없이 늘 붙는 주사위만 식에 넣는다. override 는 기본 주사위를 바꾼다.
      const extraDice = [], condDice = [], dopts = domainOpts(A, ddom, wo), seenD = new Set(), FACES = [4, 6, 8, 10, 12];
      for (const dsel of ddom) for (const e of (A.synth.dice[dsel] || [])) {
        if (seenD.has(e)) continue; seenD.add(e); const r = e.rule, C = { A, inst: e.inst, weapon: w };
        if (r.predicate && !PF.testPredicate(injectDeep(r.predicate, C), dopts)) {
          if (!w.builtin) conditional(A, e.inst, r, dsel);
          // 조건이 맞을 때만 붙는 주사위(암습 등): 식에는 넣지 않고 따로 알려 준다
          const cn = r.diceNumber != null ? evalNum(r.diceNumber, C) : 0;
          if (cn && !isNaN(cn)) condDice.push({ n: cn, die: r.dieSize ? inject(r.dieSize, C) : die, type: r.damageType ? inject(r.damageType, C) : null, category: r.category || null, critical: r.critical == null ? null : r.critical, source: e.inst.slug, sourceName: e.inst.doc.name_ko || e.inst.doc.name, pred: r.predicate });
          continue;
        }
        if (r.override) { const f = parseInt(String(die).slice(1), 10); if (r.override.upgrade) die = 'd' + FACES[Math.min(4, FACES.indexOf(f) + 1)]; else if (r.override.downgrade) die = 'd' + FACES[Math.max(0, FACES.indexOf(f) - 1)]; if (r.override.dieSize) die = inject(r.override.dieSize, C); if (num(r.override.diceNumber)) dice = r.override.diceNumber; if (r.override.damageType && s.damage) s.damage.damageType = inject(r.override.damageType, C); }
        const n = r.diceNumber != null ? evalNum(r.diceNumber, C) : 0; if (!n || isNaN(n)) continue;
        extraDice.push({ n, die: r.dieSize ? inject(r.dieSize, C) : die, type: r.damageType ? inject(r.damageType, C) : null, category: r.category || null, critical: r.critical == null ? null : r.critical, source: e.inst.slug });
      }
      R.strikes.push({ slug: w.slug, id: w.id, name: w.doc.name_ko || w.doc.name, item: w.type === 'weapon' ? w.slug : (w.builtin ? w.slug : w.slug), ability: ab, rank, mod: at.total, mods: at.mods,
        damage: { dice, die, type: s.damage ? s.damage.damageType : null, mods: dm.mods, extraDice, condDice }, dmg: damageFormula(dice, die, s.damage ? s.damage.damageType : '', dm.mods, extraDice), traits: tr.slice(), ready: (w.carry === 'held' || w.type === 'strike') && !w.broken, ranged, inv: w.invIndex != null ? w.invIndex : null, wraps: w.wraps != null ? w.wraps : null, broken: !!w.broken, builtin: !!w.builtin, fromRule: w.fromRule || null, category: s.category || null, group: s.group || null });
    }
  }
  // Foundry 가 내는 식 모양: "1d8 + 4 slashing". 같은 피해 종류·분류끼리 상수를 합치고, 분류가 다른 것(튐 등)은 따로 쓴다.
  function damageFormula(dice, die, type, mods, extraDice) {
    let c = 0; const others = [], xd = [];
    for (const d of (extraDice || [])) { if (d.critical === true || (d.type && d.type !== type)) continue; if (!d.category && d.die === die) dice += d.n; else xd.push(d); }
    for (const m of mods) { if (!m.enabled || !m.value) continue; if ((m.damageType && m.damageType !== type) || m.critical === true) continue; if (m.damageCategory) others.push(m); else c += m.value; }
    let f = dice ? dice + die : ''; const add = v => { if (!v) return; f = f ? f + (v < 0 ? ' - ' : ' + ') + Math.abs(v) : String(v); };
    add(c); for (const d of xd) f = (f ? f + ' + ' : '') + d.n + d.die; for (const m of others) add(m.value);
    return (f || '0') + (type ? ' ' + type : '');
  }

  // 7) 저항·약점·면역
  function phaseAfter(A) {
    const R = A.out; R.resist = []; R.weak = []; R.immune = [];
    for (const { inst, rule } of A.synth.iwr) {
      const C = { A, inst, armor: A.armor };
      if (rule.key === 'ActiveEffectLike') { applyAEL(A, inst, rule); continue; }
      if (rule.predicate && !test(A, rule.predicate, C)) { conditional(A, inst, rule, rule.key.toLowerCase()); continue; }
      const types = (Array.isArray(rule.type) ? rule.type : [rule.type]).map(t => inject(t, C));
      const v = rule.key === 'Immunity' ? null : evalNum(rule.value, C); if (rule.key !== 'Immunity' && isNaN(v)) { A.ledger.unresolved.push({ item: inst.slug, key: rule.key, ref: String(rule.value) }); continue; }
      const tgt = rule.key === 'Resistance' ? R.resist : (rule.key === 'Weakness' ? R.weak : R.immune);
      for (const t of types) { const cur = t === 'custom' ? null : tgt.find(x => x.type === t); if (cur) { if (v != null && v > cur.value) { cur.value = v; cur.source = inst.slug; } } else tgt.push({ type: t, value: v, source: inst.slug, label: rule.label || null, exceptions: rule.exceptions || [] }); }
      A.ledger.applied++;
    }
  }

  // ─────────────────────────────── 결과
  function run(doc, auto) {
    const A = newActor(doc); A.autoConditions = auto || [];
    collect(A); prepBase(A); phaseApply(A); settleSkills(A); numericOptions(A); phaseBefore(A); derived(A); phaseAfter(A);
    return A;
  }
  function derive(doc) {
    let A = run(doc);
    // 부피가 한계를 넘으면 과적 상태가 저절로 붙는다 (속도 −10, 서투름 1)
    if (A.out.bulk.value > A.out.bulk.enc && !A.items.some(i => i.type === 'condition' && i.slug === 'encumbered')) A = run(doc, ['encumbered']);
    const S = A.system, R = A.out;
    const SIT = situationViews(A, R);
    const sheet = {
      level: A.level,
      abilities: Object.fromEntries(ABILS.map(a => [a, { mod: S.abilities[a].mod, partial: !!A.partial[a] }])),
      keyAbility: S.details.keyability.value,
      hp: R.stats.hp, ac: R.stats.ac, perception: R.stats.perception, initiative: R.stats.initiative, saves: R.saves, classDC: R.stats.classDC || null,
      skills: R.skills, lores: R.lores, speeds: R.speeds, casting: R.casting, strikes: R.strikes, bulk: R.bulk, focus: R.focus, grantedFocus: R.grantedFocus || [], grantedInnate: R.grantedInnate || [],
      senses: R.senses, languages: S.details.languages.value.slice(), size: S.traits.size.value, traits: S.traits.value.slice(),
      resist: R.resist, weak: R.weak, immune: R.immune,
      proficiencies: clone(S.proficiencies), attributes: clone(S.attributes), resources: clone(S.resources),
      conditions: A.items.filter(i => i.type === 'condition').map(i => ({ slug: i.slug, value: i.badge, source: i.grantedBy })),
      items: A.items.filter(i => i.type !== 'strike' && i.type !== 'condition').map(i => ({ slug: i.slug, type: i.type, category: i.doc.system.category || null, level: i.level || 0, slot: i.slot || null, grantedBy: i.grantedBy || null, alias: i.doc.system.fvttSlug || null, choices: i.sel,
        name: i.doc.name_ko || i.doc.name, nameEn: i.doc.name_en || i.doc.name, actionType: (i.doc.system.actionType && i.doc.system.actionType.value) || null, actions: (i.doc.system.actions && i.doc.system.actions.value) || null })),
      toggles: A.toggles.map(t => Object.assign({}, t, { label: (t.label && (L(t.label) !== t.label ? L(t.label) : (/[가-힣]/.test(t.label) ? t.label : null))) || t.itemName, suboptions: t.suboptions.map(o => ({ value: o.value, label: L(o.label) })) })),
      choices: choiceViews(A), situations: SIT, ledger: A.ledger, options: A.opts,
    };
    Object.defineProperty(sheet, '_A', { value: A, enumerable: false });   // 선택지 목록을 물을 때 쓴다 (optionsFor)
    return sheet;
  }

  // ─────────────────────────────── 선택지 목록 (화면의 「선택」 칸이 쓴다)
  // 원본 항목 하나의 조건 판정용 표지. filter 로 주어지는 선택 목록을 펼칠 때 쓴다.
  function docOptions(d) {
    const sy = d.system || {}, o = new Set(); const slug = sy.slug || sluggify(d.name);
    const feature = d.type === 'feat' && (sy.category === 'classfeature' || sy.category === 'ancestryfeature');
    o.add('item:type:' + (feature ? 'feature' : d.type)); o.add('item:slug:' + slug); o.add('item:' + slug);
    if (sy.category) o.add('item:category:' + sy.category);
    const lv = sy.level && sy.level.value; if (num(lv)) { o.add('item:level:' + lv); if (d.type === 'spell') o.add('item:rank:' + lv); }
    for (const t of ((sy.traits && sy.traits.value) || [])) o.add('item:trait:' + t);
    for (const t of ((sy.traits && sy.traits.otherTags) || [])) o.add('item:tag:' + t);
    if (sy.traits && sy.traits.rarity) o.add('item:rarity:' + sy.traits.rarity);
    for (const t of ((sy.traits && sy.traits.traditions) || [])) o.add('item:tradition:' + t);
    if (d.type === 'spell' && sy.ritual) o.add('item:ritual');
    if (sy.group) o.add('item:group:' + sy.group); if (sy.baseItem) o.add('item:base:' + sy.baseItem);
    if (sy.ancestry && sy.ancestry.slug) o.add('item:ancestry:' + sy.ancestry.slug);
    return o;
  }
  let _wgroups = null;
  function weaponGroups() { if (!_wgroups) { const g = new Set(); for (const d of PF.all('equipment')) if (d.type === 'weapon' && d.system.group) g.add(d.system.group); _wgroups = [...g].sort(); } return _wgroups; }
  const CONFIG_LIST = {
    skills: () => Object.keys(SKILLS).map(k => ({ value: k, label: L('PF2E.Skill.' + cap(k)) })),
    saves: () => Object.keys(SAVES).map(k => ({ value: k, label: L('PF2E.Saves' + cap(k)) })),
    abilities: () => ABILS.map(k => ({ value: k, label: L('PF2E.Ability' + cap(k)) })),
    weaponGroups: () => weaponGroups().map(g => ({ value: g, label: L('PF2E.WeaponGroup' + cap(g)) })),
  };
  const sameVal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const itemOpt = d => ({ value: uuidOf(d) || d.system.slug, label: d.name_ko || d.name, slug: d.system.slug, level: (d.system.level && d.system.level.value) || 0, img: d.img || null });
  // 한 선택의 선택지 전부. null = 목록을 낼 수 없음(직접 입력). 화면이 물을 때만 계산한다(목록이 수천 개일 수 있다).
  function optionsFor(sheet, index) { const A = sheet && sheet._A, c = A && A.choices[index]; return c ? listOptions(A, c) : null; }
  // 옛 앱이 재주 하나에 값 하나로 적어 둔 선택: 선택지 목록에서 같은 것을 찾아 그 값으로 바꾼다. 목록을 알 수 없으면 그대로, 목록에 없으면 버린다(다시 묻는다).
  function legacyValue(A, inst, rule, raw) {
    let list = null; try { list = listOptions(A, { inst, rule, value: null }); } catch (e) { list = null; }
    if (!list) return raw;
    const n = x => String(x).toLowerCase().replace(/\(.*?\)/g, '').replace(/[\s_-]+/g, ''), r = n(raw);
    const hit = list.find(o => sameVal(o.value, raw)) || list.find(o => typeof o.value !== 'object' && n(o.value) === r) || list.find(o => o.slug && n(o.slug) === r) || list.find(o => n(o.label) === r);
    if (hit) return hit.value;
    // 옛 저장 「한글 (English)」: 한글 이름은 용어를 고치면 바뀌므로 괄호 안 영어 이름으로 slug와 맞춘다
    const m = String(raw).match(/\(([A-Za-z][^()]*)\)\s*$/);
    if (m) { const e = n(m[1].replace(/['’]/g, '')); const h2 = list.find(o => o.slug && n(o.slug) === e); if (h2) return h2.value; }
    return null;
  }
  function listOptions(A, c) {
    if (c.text) return null;
    const { inst, rule } = c, C = { A, inst }; let ch = rule.choices;
    if (typeof ch === 'string') {
      if (/deities\.domains$/.test(ch)) {   // 신격의 영역. 같은 재주를 여러 번 고르면 매번 다른 영역(영역 입문자)
        const dd = (A.deity && A.deity.doc.system.domains) || {};
        const taken = A.choices.filter(x => x.inst !== inst && x.inst.slug === inst.slug && x.rule === rule && x.value != null).map(x => x.value);
        return [].concat(dd.primary || [], dd.alternate || []).filter(v => !taken.includes(v) || sameVal(v, c.value)).map(v => ({ value: v, label: L('PF2E.Item.Deity.Domain.' + cap(v) + '.Label') }));
      }
      ch = { config: ch };
    }
    if (Array.isArray(ch)) {
      const out = [];
      for (const o of ch) {
        if (o.predicate && !test(A, o.predicate, C) && !sameVal(o.value, c.value)) continue;
        let label = o.label ? L(o.label) : null, extra = null;
        if (typeof o.value === 'string' && (o.value.startsWith('Compendium.') || !label)) { const d = refItem(o.value); if (d) { extra = itemOpt(d); if (!label || label === o.label) label = extra.label; } }
        out.push(Object.assign({}, extra, { value: o.value, label: label || String(o.value) }));
      }
      return out;
    }
    if (!ch || typeof ch !== 'object') return null;
    if (ch.ownedDomains) {   // 보탠 규칙: 이미 고른 영역 가운데서(같은 재주를 여러 번 고르면 서로 다른 영역)
      const taken = A.choices.filter(x => x.inst !== inst && x.rule === rule && x.value != null).map(x => x.value);
      return ownedDomains(A).filter(v => !taken.includes(v) || sameVal(v, c.value)).map(v => ({ value: v, label: L('PF2E.Item.Deity.Domain.' + cap(v) + '.Label') }));
    }
    if (ch.config) {
      const mk = CONFIG_LIST[ch.config]; if (!mk) return null; let list = mk();
      if (ch.predicate) list = list.filter(o => sameVal(o.value, c.value) || PF.testPredicate(JSON.parse(JSON.stringify(ch.predicate).replace(/\{choice\|value\}/g, o.value)), A.opts));
      return list;
    }
    if (ch.filter) {
      const type = ch.itemType || 'feat'; const cat = { feat: 'feats', deity: 'deities', heritage: 'heritages', ancestry: 'ancestries', spell: 'spells', weapon: 'equipment', armor: 'equipment', shield: 'equipment', equipment: 'equipment', action: 'actions' }[type] || 'feats';
      const filter = injectDeep(ch.filter, C), out = [];
      // 고른 재주가 서브클래스(결단·뮤즈)를 묻는 것은 '자기 것이 아닌' 서브클래스다
      const notOwn = inst.slot && A.B.subclass && ch.filter.some(f => typeof f === 'string' && /^item:tag:/.test(f)) ? A.B.subclass : null;
      // 보탠 규칙 ChoiceSetPatch: 앞선 선택(prereqOf)의 이름이 선행 조건에 적힌 것만 남긴다(다채로운 뮤즈 → 그 뮤즈의 재주)
      const patch = rulesOf(inst.doc).find(r => r.key === 'ChoiceSetPatch' && r.flag === c.flag); let need = null;
      if (patch && patch.prereqOf) { const sd = inst.selDoc && inst.selDoc[patch.prereqOf]; if (!sd) return []; need = String(sd.name_en || sd.name || '').toLowerCase(); }
      for (const d of PF.all(cat)) {
        if (notOwn && d.system.slug === notOwn) continue;
        if (need && !(((d.system.prerequisites && d.system.prerequisites.value) || []).some(q => String(q.value || '').toLowerCase().indexOf(need) !== -1))) continue;
        const o = docOptions(d); let ok;
        try { ok = PF.testPredicate(filter, o); if (!ok) { const m = new Set(A.opts); for (const x of o) m.add(x); ok = PF.testPredicate(filter, m); } } catch (e) { ok = false; }
        if (!ok) continue; const io = itemOpt(d); if (ch.slugsAsValues) io.value = io.slug; out.push(io);
      }
      return out.sort((a, b) => a.level - b.level || String(a.label).localeCompare(String(b.label), 'ko'));
    }
    return null;
  }
  function valueLabel(A, c) {
    const v = c.value; if (v == null) return null; if (c.text) return String(v);
    const ch = c.rule.choices;
    if (Array.isArray(ch)) { const o = ch.find(x => sameVal(x.value, v)); if (o && o.label) { const l = L(o.label); if (l !== o.label || !String(l).startsWith('PF2E.')) return l; } }
    if (typeof v === 'string') { const d = refItem(v); if (d && (v.startsWith('Compendium.') || !Array.isArray(ch))) return d.name_ko || d.name; }
    if (ch && ch.ownedDomains) return L('PF2E.Item.Deity.Domain.' + cap(v) + '.Label');
    const cfg = typeof ch === 'string' ? ch : (ch && ch.config); if (cfg && CONFIG_LIST[cfg]) { const o = CONFIG_LIST[cfg]().find(x => x.value === v); if (o) return o.label; }
    if (typeof ch === 'string' && /deities\.domains$/.test(ch)) return L('PF2E.Item.Deity.Domain.' + cap(v) + '.Label');
    return typeof v === 'object' ? (v.label ? L(v.label) : JSON.stringify(v)) : String(v);
  }
  // 이 캐릭터의 효과 가운데 "대상의 상태"를 조건으로 삼는 것이 있으면, 그 상황을 켜고 끌 수 있게 내놓는다.
  //   (암습의 "대상이 무방비" 등. 목록은 데이터에서 나온다 — 조건에 그 말이 없는 캐릭터에게는 나오지 않는다)
  function situationViews(A, R) {
    const found = new Set(), tg = (A.doc.play && A.doc.play.toggles) || {};
    const walk = p => { if (typeof p === 'string') { if (/^target:condition:[a-z-]+$/.test(p)) found.add(p); } else if (Array.isArray(p)) p.forEach(walk); else if (p && typeof p === 'object') Object.values(p).forEach(walk); };
    for (const inst of A.items) { if (inst.suppressed) continue; for (const r of rulesOf(inst.doc)) if (r.predicate) walk(r.predicate); }
    for (const k in tg) if (k.charAt(0) === '@' && tg[k]) found.add(k.slice(1));
    return Array.from(found).sort().map(o => {
      const slug = o.split(':')[2], d = PF.ref('conditions', slug);
      // 같은 옵션을 켜는 스위치가 재주에 이미 있으면(암습의 "무방비 대상") 그것과 한 몸으로 다룬다
      const t = A.toggles.find(x => x.option === o && !x.always); if (t) t.situation = true;
      return { option: o, key: t ? o : '@' + o, condition: slug, label: '대상이 ' + ((d && (d.name_ko || d.name)) || slug) + ' 상태', on: t ? !!t.on : !!tg['@' + o] };
    });
  }
  function choiceViews(A) {
    return A.choices.map((c, i) => ({ index: i, key: choiceKey(c.inst), item: c.inst.slug, itemName: c.inst.doc.name_ko || c.inst.doc.name, itemType: c.inst.type, level: c.inst.level || 0, slot: c.inst.slot || null, grantedBy: c.inst.grantedBy || null,
      flag: c.flag, prompt: c.prompt || L(c.rule.prompt) || null, value: c.value, valueLabel: valueLabel(A, c), valueSlug: (c.inst.selDoc && c.inst.selDoc[c.flag] && c.inst.selDoc[c.flag].system.slug) || null, valueType: (c.inst.selDoc && c.inst.selDoc[c.flag] && c.inst.selDoc[c.flag].type) || null, how: c.how, text: !!c.text }));
  }

  // 정답지 대조용 평평한 값 (tools/oracle/compare.mjs 의 values 형식)
  function flat(sheet) {
    const P = sheet.proficiencies, pick = (o, ks) => Object.fromEntries(Object.keys(o).filter(k => !ks || ks.includes(k) || (o[k].rank || 0) > 0).map(k => [k, o[k].rank || 0]));
    const sense = s => s.type + (s.acuity && s.acuity !== 'precise' ? '(' + s.acuity + ')' : '') + (s.range ? ' ' + s.range : '');
    return {
      hp: sheet.hp.value, ac: sheet.ac.value, fort: sheet.saves.fortitude.value, ref: sheet.saves.reflex.value, will: sheet.saves.will.value, perception: sheet.perception.value,
      classDC: sheet.classDC ? sheet.classDC.value : null, speed: sheet.speeds.land.value,
      abilities: Object.fromEntries(Object.entries(sheet.abilities).map(([k, v]) => [k, v.mod])),
      skills: Object.fromEntries(Object.entries(sheet.skills).map(([k, v]) => [k, v.value])), skillRanks: Object.fromEntries(Object.entries(sheet.skills).map(([k, v]) => [k, v.rank])),
      lores: Object.fromEntries(sheet.lores.map(l => [l.name, { mod: l.value, rank: l.rank }])),
      ranks: { fort: sheet.saves.fortitude.rank, ref: sheet.saves.reflex.rank, will: sheet.saves.will.rank, perception: sheet.perception.rank, classDC: sheet.classDC ? sheet.classDC.rank : 0,
        attacks: pick(P.attacks), defenses: pick(P.defenses, ['unarmored', 'light', 'medium', 'heavy']), spellcasting: P.spellcasting.rank },
      focusCast: (c => c ? { dc: c.dc, atk: c.atk } : null)(sheet.casting.find(c => c.source === 'focus') || sheet.casting.find(c => c.source === 'class' || c.source === 'archetype')),
      casting: sheet.casting.filter(c => c.source !== 'focus' && c.source !== 'innate').map(c => ({ dc: c.dc, atk: c.atk, slots: c.slots || {} })),   // 집중 주문만 쓰는 항목은 정답지에 없다
      strikes: Object.fromEntries(sheet.strikes.map(s => [s.slug, { mod: s.mod, dmg: s.dmg }])),
      senses: sheet.senses.map(sense), languages: sheet.languages, size: sheet.size, focus: sheet.focus.max,
      resist: sheet.resist.map(x => x.type + ':' + x.value), weak: sheet.weak.map(x => x.type + ':' + x.value), immune: sheet.immune.map(x => x.type),
      speeds: Object.fromEntries(Object.entries(sheet.speeds).map(([k, v]) => [k, v.value])), bulk: sheet.bulk,
    };
  }

  const API = { derive, flat, optionsFor, stack: stackMods, setLabels, setSlots, slotsFor, setSupplements, rulesOf, slotData, label: L, evalNum, sluggify, ABILS, SKILLS, SAVES, RANK_NAME, ROLL_TIME, NOT_SHEET, _newActor: newActor };
  root.PFCore = API;
  if (isNode && typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
