// ═══════════════════════════════════════════════
//  Foundry VTT로 내보내기 — Pathbuilder 2e 형식 JSON
//  Foundry PF2e 시스템에서 Sepi's Pathforge Importer 모듈의 「파일」 또는 「붙여 넣기」로 가져온다.
//
//  구조: snapshot()      지금 앱 상태를 중립 자료로 읽는다 (화면·state 접근은 여기에만 둔다)
//        toPathbuilder() 중립 자료 → Pathbuilder 형식 (순수 변환, 화면을 모른다)
//  재설계(PLAYER_SHEET_REDESIGN.md)에서 계산 코어가 생기면 snapshot()만 코어 출력으로 바꾼다.
// ═══════════════════════════════════════════════
(function (root) {
  'use strict';
  const ATTRS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const SKILL_IDS = ['acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation', 'medicine', 'nature', 'occultism', 'performance', 'religion', 'society', 'stealth', 'survival', 'thievery'];
  const TRADS = ['arcane', 'divine', 'occult', 'primal'];
  const cap = (s) => s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : s;

  // "한글명 (English Name)" → "English Name". 괄호가 겹친 이름("신성(클레릭) (Deity (Cleric))")도 처리.
  function enOf(name) {
    const s = String(name || '').trim();
    if (!s.endsWith(')')) return '';
    let depth = 0;
    for (let i = s.length - 1; i >= 0; i--) {
      if (s[i] === ')') depth++;
      else if (s[i] === '(') { depth--; if (depth === 0) return (i > 0 && s[i - 1] === ' ') ? s.slice(i + 1, -1).trim() : ''; }
    }
    return '';
  }
  const en = (o) => (o && (o.en || o.name_en || (o._doc && (o._doc.name_en || o._doc.name)))) || '';
  const el = (id) => document.getElementById(id);
  const val = (id) => { const e = el(id); return e ? e.value : undefined; };
  const int = (v) => { const n = parseInt(v, 10); return isNaN(n) ? 0 : n; };

  // ── 카탈로그 조회(영문명 해소) ──
  let _featByEn = null;
  function featByEn(name) {
    const all = (typeof _allFeats === 'function') ? _allFeats() : [];
    if (!_featByEn || _featByEn._n !== all.length) {
      _featByEn = new Map(); _featByEn._n = all.length;
      all.forEach(f => { if (f && f.name_en) { const k = f.name_en.toLowerCase(), cur = _featByEn.get(k); if (!cur || (cur.acquisition === 'auto' && f.acquisition !== 'auto')) _featByEn.set(k, f); } });   // 이름이 같으면 고를 수 있는 재주를 앞세운다
    }
    return _featByEn.get(String(name || '').toLowerCase()) || null;
  }
  function featById(id) { try { return (id && typeof PF2eFeat !== 'undefined') ? PF2eFeat.getFeatLegacy(id) : null; } catch (e) { return null; } }
  function spellEn(entry) {
    if (!entry) return '';
    const id = typeof entry === 'object' ? entry.id : null;
    const name = typeof entry === 'object' ? entry.name : entry;
    let sp = null;
    try { if (id && typeof PF2eSpell !== 'undefined') sp = PF2eSpell.getSpellLegacy(id); } catch (e) {}
    if (!sp) { const e2 = enOf(name); if (e2) return e2; }
    try { if (!sp && typeof PF2eSpell !== 'undefined') sp = PF2eSpell.getSpellLegacy(name) || (typeof spellSlug === 'function' ? PF2eSpell.getSpellLegacy(spellSlug(name)) : null); } catch (e) {}
    return (sp && sp.name_en) || '';
  }
  // 서브클래스의 Foundry 쪽 이름. 큐레이션 이름이 줄여 적힌 경우(드루이드 "Animal" → "Animal Order")를 저장소 이름으로 맞춘다.
  function subclassEn(sub, cls) {
    const base = en(sub);
    const bySlug = featById(sub.slug) || featById(sub.id);
    if (bySlug && bySlug.name_en) return bySlug.name_en;
    if (!base) return '';
    if (featByEn(base)) return base;
    const tries = [base + ' Order', base + ' Muse', base + ' Racket', base + ' Instinct', base + ' Mystery', base + ' Patron', (cls ? en(cls) + ' ' : '') + base];
    for (const t of tries) { if (featByEn(t)) return featByEn(t).name_en; }
    return base;
  }
  function itemEn(e) {
    const d = e && (e._data || e._dbData);
    if (d && d.name_en) return d.name_en;
    try { const it = (typeof PF2eEquip !== 'undefined') ? PF2eEquip.getEquipLegacy((d && d.id) || e.name) : null; if (it && it.name_en) return it.name_en; } catch (e2) {}
    return enOf(e && e.name) || '';
  }

  // 속성 룬의 Foundry 열쇠: flaming-greater → greaterFlaming. Foundry 는 리마스터 전 이름으로 부르는 것이 있고, 아예 없는 것은 null
  const OLD_RUNE = { vitalizing: 'disrupting', animated: 'dancing', quickstrike: 'speed', 'spell-reservoir': 'spell-storing', 'called-lastwall': 'called' };
  const NOT_RUNE = /^(avernus-.*|energy-absorbing(-greater)?|adamantine-echo|caverns-heart|forgefathers-seal|energy-resistant(-greater)?)$/;
  function runeKey(id) {
    if (!id || NOT_RUNE.test(id)) return null;
    let m = /^energy-resistant(?:-(greater))?-(\w+)$/.exec(id), q = m ? m[2] + '-resistant' : id, g = m ? m[1] : '';
    if (!m && !OLD_RUNE[id] && (m = /^(.+)-(lesser|moderate|greater|major|true)$/.exec(id))) { q = m[1]; g = m[2]; }
    return ((g ? g + '-' : '') + (OLD_RUNE[q] || q)).replace(/-(\w)/g, (_, c) => c.toUpperCase());
  }

  // ═══ 1. 지금 앱 상태 → 중립 자료 ═══
  function snapshot() {
    const st = (typeof state !== 'undefined' && state) ? state : {};   // cs_data.js의 전역 state
    const warn = [];
    const data = (typeof collectData === 'function') ? collectData() : {};
    const level = (typeof getLevel === 'function') ? getLevel() : int(val('f-level')) || 1;
    const cls = st.selectedClass, anc = st.selectedAncestry, her = st.selectedHeritage, bg = st.selectedBackground;
    const sub = (st.selectedSubclass && cls && st.selectedSubclass.class_id === cls.id) ? st.selectedSubclass : null;
    if (!cls) warn.push('클래스가 선택되지 않았습니다.');
    if (!anc) warn.push('혈통이 선택되지 않았습니다.');
    if (!bg) warn.push('배경이 선택되지 않았습니다.');

    let deity = null;
    try { if (st.deity && typeof _getDeity === 'function') deity = _getDeity(st.deity); } catch (e) {}

    const abilities = {};
    ATTRS.forEach(a => { const m = (typeof calcMod === 'function') ? calcMod(a) : { mod: 0, partial: false }; abilities[a] = { mod: m.mod, partial: !!m.partial }; });
    const b = st.boosts || {};
    const keyAbility = b.cls || ((typeof getClassKeyAttr === 'function') ? getClassKeyAttr() : '') || '';

    const p = data.profs || {};
    const profs = {
      classDC: int(p.classdc), perception: int(p.perc), fortitude: int(p.fort), reflex: int(p.ref), will: int(p.will),
      heavy: int(p.armorHeavy), medium: int(p.armorMedium), light: int(p.armorLight), unarmored: int(p.armorUnarmored),
      advanced: int(p.weaponAdvanced), martial: int(p.weaponMartial), simple: int(p.weaponSimple), unarmed: int(p.weaponUnarmed),
      spell: int(p.spatk),
    };
    const skills = {};
    SKILL_IDS.forEach(id => { skills[id] = int((data.skillProfs || {})[id]); });

    // 지식: 부여된 것(출처 추적) + 직접 추가한 것
    const lores = [];
    const loreName = (n) => { const t = String(n || '').trim(); return /(지식|Lore)$/i.test(t) ? t : t + ' 지식'; };
    (st._loreSources || []).forEach(s => { if (s && s.name && s.kind === 'background') lores.push({ name: loreName(s.name), rank: s.rank || 2 }); });
    (st.customLores || []).forEach(s => { if (s && s.name) lores.push({ name: loreName(s.name), rank: s.rank || 2 }); });

    // 재주: 고른 것과 부여된 것을 나눈다. 부여된 것은 Foundry가 스스로 부여하므로 참고용으로만 남긴다.
    const feats = [], granted = [];
    const SLOT = { ancestry: 'Ancestry Feat', class: 'Class Feat', general: 'General Feat', skill: 'Skill Feat', archetype: 'Archetype Feat' };
    Object.keys(st.feats || {}).forEach(cat => {
      (st.feats[cat] || []).forEach(e => {
        if (!e || !e.name) return;
        const id = e.id || e._featId || e.slug || null;
        const enName = enOf(e.name);
        const byId = featById(id);   // 저장된 id 의 영문명이 이름과 같으면 그 재주가 맞다(이름이 같은 재주·특성이 따로 있는 경우)
        let f = (byId && enName && String(byId.name_en || '').toLowerCase() === enName.toLowerCase()) ? byId : ((enName && featByEn(enName)) || byId);
        if (f && id && f.id !== id && enName) warn.push('재주 식별값이 이름과 다릅니다: ' + e.name + ' (저장된 id: ' + id + ')');
        const name = (f && f.name_en) || enName;
        if (!name) { warn.push('영문명을 찾지 못한 재주: ' + e.name); return; }
        const isGranted = !!(e._auto || e._grantedBy || e._subclass || e._choiceGrant || e._fromHeritage || e._fromFeat || e._sourceFeat);
        const rec = { name, slug: (f && f.id) || id, level: int(e.level) || 1, choice: e.choice || null, cat };
        if (isGranted && !e._fromBackground) { granted.push(rec); return; }
        if (e._fromBackground) rec.type = 'Awarded Feat';
        else if (f && f.category === 'archetype') rec.type = 'Archetype Feat';
        else rec.type = SLOT[cat] || 'Awarded Feat';
        feats.push(rec);
      });
    });

    // 다른 재주·특성이 물어서 고른 것(「타고난 야망」의 클래스 재주, 「조상의 파라곤」의 혈통 재주 등).
    //   Foundry는 이것을 스스로 정하지 못한다. 고른 재주는 "어느 재주의 선택인지"와 함께, 고른 특성은 특성 목록에 적어 보낸다.
    const chosenFeatures = [], choiceAnswers = [];
    let S = null; try { S = (typeof PFBridge !== 'undefined' && PFBridge.current) ? PFBridge.current() : null; } catch (e) { S = null; }
    if (S && Array.isArray(S.choices)) {
      const itemOf = slug => S.items.find(i => i.slug === slug) || null;
      S.choices.forEach(c => {
        if (c.value == null || c.valueType !== 'feat' || !c.valueSlug) return;
        const fd = featById(c.valueSlug), it = itemOf(c.valueSlug), par = itemOf(c.item);
        const name = (it && it.nameEn) || (fd && fd.name_en); if (!name) return;
        if (fd && fd.acquisition === 'auto') { if (!chosenFeatures.includes(name)) chosenFeatures.push(name); return; }   // 클래스 특성·혈통 특성
        if (feats.some(f => f.name === name)) return;   // 슬롯에서 따로 고른 같은 재주가 있으면 그것으로 충분하다
        feats.push({ name, slug: c.valueSlug, level: Math.max(1, int(c.level) || 1), choice: null, cat: 'chosen', type: 'Awarded Feat', parent: (par && par.nameEn) || null });
      });
      // 재주가 아닌 답(피해 유형, 기술, 지형 등): 그 재주를 고른 줄이 있으면 거기에 붙이고, 없으면(클래스 특성 등) 특성 목록에 적는다.
      //   가져오는 쪽은 둘 다 선택지의 값과 맞대어 답으로 쓴다.
      S.choices.forEach(c => {
        if (c.value == null || c.text || c.valueType || typeof c.value !== 'string') return;
        if (c.flag === 'focusTradition' || c.flag === 'innateTradition') return;   // 앱이 보탠 전통 선택: 답은 주문 항목의 전통으로 나간다
        const sk = /^system\.skills\.([a-z-]+)\.rank$/.exec(c.value), v = sk ? sk[1] : c.value;   // 기술을 고르는 선택은 값이 경로로 적혀 있다(지휘자의 기술)
        if (/[.{|]/.test(v)) return;
        const par = itemOf(c.item), row = (par && par.nameEn) ? feats.find(f => f.name === par.nameEn && !f.choice && f.extra == null) : null;
        if (row) row.extra = v;
        else choiceAnswers.push(v.split('-').map(cap).join(' '));   // 같은 답이 두 번이면 두 번 적는다(몽크의 완벽으로 가는 길: 인내 → 반사 → 인내)
      });
    }

    // 장비
    const weapons = [], armor = [], gear = [], REIN = ['minor', 'lesser', 'moderate', 'greater', 'major', 'supreme'];
    const docAt = (id) => { try { return (id && (PF2eData.ref('equipment', id) || PF2eData.closed('equipment', id))) || null; } catch (e) { return null; } };
    // 새긴 룬: 위력·강타·탄력·방패 강화는 숫자로, 속성 룬은 Foundry 의 열쇠를 띄어 쓴 영문("Greater Fire Resistant")으로 적는다.
    // Foundry 룬 목록에 없는 것은 물건으로 따로 내보낸다. e 가 가방 안이면 idx = -1 이고 룬은 e._runes 에 있다
    const runesOf = (e, idx) => {
      const list = idx >= 0 ? _getAttachedRunes(idx).concat(_numberRunes(idx).map(_runeEntry)) : ((e && e._runes) || []);
      const o = { pot: 0, str: 0, res: 0, rein: 0, prop: [], add: [] };
      list.forEach(r => {
        const d = r._runeData || {}, id = (r._data && r._data.id) || '';
        if (d.runeType === 'potency') o.pot = int(d.runeValue); else if (d.runeType === 'striking') o.str = int(d.runeValue); else if (d.runeType === 'resilient') o.res = int(d.runeValue);
        else if (/^reinforcing/.test(id)) o.rein = REIN.indexOf(id.split('-').pop()) + 1;
        else if (d.runeType === 'boss' || d.runeType === 'spikes') o.add.push(d.runeType === 'boss' ? 'Shield Boss' : 'Shield Spikes');
        else { const k = runeKey(id); if (k) o.prop.push(k.replace(/[A-Z]/g, ' $&').replace(/^./, c => c.toUpperCase())); else { gear.push(Object.assign({ name: runeEn(r), qty: 1 }, more(r))); warn.push('Foundry 룬 목록에 없어 물건으로 따로 넣은 룬: ' + r.name); } }
      });
      // 완성품이 처음부터 지닌 위력, 강타, 탄력 룬도 적는다. 임포터가 이 숫자로 덮어쓰므로 0으로 나가면 룬이 사라진다. 속성 룬은 물건에 그대로 있어 적지 않는다
      const own = (docAt(e && e._data && e._data.id) || {}).system, R = (own && own.runes) || {};
      o.pot = Math.max(o.pot, int(R.potency)); o.str = Math.max(o.str, int(R.striking)); o.res = Math.max(o.res, int(R.resilient));
      return o;
    };
    const runeEn = (r) => { const id = (r._data && r._data.id) || '', d = docAt(id) || docAt(id.replace(/-(acid|cold|electricity|fire)$/, '')); return (d && (d.name_en || d.name)) || itemEn(r); };
    // Pathbuilder 형식에 없는 것: 담긴 주문, 쓴 횟수, 모험 아이템의 한국어 이름(월드의 아이템을 찾는 데 쓴다)
    const more = (e) => {
      const o = {}, d = docAt(e && e._data && e._data.id), sp = (e && e._spells || []).map(x => ({ slug: x.id, name: spellEn(x) || x.name, rank: int(x.rank) }));
      if (sp.length) o.spells = sp;
      if (PFAdventure.is(d)) o.ko = PFAdventure.exportName(d);
      const t = (typeof GearUses !== 'undefined' && e && !e._isRune) ? GearUses.tracks(e).filter(x => !x.over && x.key !== 'c' && !x.up) : [];
      if (t.length === 1 && t[0].left < t[0].max) o.used = t[0].max - t[0].left;
      return o;
    };
    const STR = ['', 'striking', 'greaterStriking', 'majorStriking'], RES = ['', 'resilient', 'greaterResilient', 'majorResilient'];
    (st.weapons || []).forEach(w => {
      if (!w || w._isShield) return;
      const d = w._dbData || {};
      const name = d.name_en || itemEn(w);
      if (!name) { warn.push('영문명을 찾지 못한 무기: ' + w.name); return; }
      const dmg = String(d.damage || w.dmg || '').match(/(\d*)d(\d+)\s*([A-Za-z])?/);
      const i = w._fromEquip == null ? -1 : w._fromEquip, e = (st.equip || [])[i], r = runesOf(e, i);
      weapons.push(Object.assign({ name, qty: (e && int(e.qty)) || 1, prof: d.catSlug || 'simple', die: dmg ? 'd' + dmg[2] : '', damageType: dmg && dmg[3] ? dmg[3].toUpperCase() : '',
        pot: r.pot || int(w._potency), str: STR[r.str || int(w._striking)] || '', runes: r.prop }, more(e)));
    });
    const containers = [];
    const putEquip = (e, cont) => {
      if (!e || !e.name) return;
      if (e._isRune) { if (e._attachedTo == null || cont) { const n = runeEn(e); if (n) gear.push(Object.assign({ name: n, qty: int(e.qty) || 1, container: cont }, more(e))); } return; }
      const name = itemEn(e);
      if (!name) { warn.push('영문명을 찾지 못한 장비(직접 만든 장비는 내보내지 않습니다): ' + e.name); return; }
      const d = e._data || e._dbData || {};
      const arms = ['weapon', 'armor', 'shield'].includes(e._type), r = arms ? runesOf(e, cont ? -1 : (st.equip || []).indexOf(e)) : null, x = Object.assign(cont ? { container: cont } : {}, more(e)), qty = int(e.qty) || 1;
      if (e._type === 'weapon') {                             // 가방 안의 무기. 꺼내 둔 무기는 위의 무기 탭 카드에서 처리
        const dmg = String(d.damage || e.dmg || '').match(/(\d*)d(\d+)\s*([A-Za-z])?/);
        weapons.push(Object.assign({ name, qty, prof: d.catSlug || 'simple', die: dmg ? 'd' + dmg[2] : '', damageType: dmg && dmg[3] ? dmg[3].toUpperCase() : '', pot: r.pot, str: STR[r.str] || '', runes: r.prop }, x));
      } else if (e._type === 'armor') {
        armor.push(Object.assign({ name, qty, prof: d.catSlug || 'light', worn: !cont && !!e._equipped && !st.armorStowed, pot: r.pot, res: RES[r.res] || '', runes: r.prop }, x));
      } else if (e._type === 'shield') {
        armor.push(Object.assign({ name, qty, prof: 'shield', worn: !cont && !!e._equipped && !st.shieldStowed, pot: 0, res: '', runes: r.rein ? ['Reinforcing Rune (' + cap(REIN[r.rein - 1]) + ')'] : [] }, x));
        r.add.forEach(n => weapons.push(Object.assign({ name: n, qty: 1, prof: 'martial', die: 'd6', damageType: n === 'Shield Boss' ? 'B' : 'P', pot: 0, str: '', runes: [] }, cont ? { container: cont } : {})));
      } else {
        gear.push(Object.assign({ name, qty, invested: !cont && !!e._invested, container: cont }, more(e)));
      }
    };
    (st.equip || []).forEach(e => { if (e && e._type === 'weapon') return; putEquip(e, null); });   // 무기는 무기 탭 카드에서 처리
    // 보관 용기: 이름이 장비 목록에 있으면 그 물건으로, 없으면 같은 이름의 빈 용기로 들어간다
    (st.containers || []).forEach((c, ci) => {
      if (!c) return;
      const key = 'pf-container-' + (ci + 1);
      containers.push({ key, name: itemEn({ name: c.name }) || String(c.name || '').trim() || 'Backpack', ignoreBulk: !!c.ignoreBulk });
      (c.items || []).forEach(e => putEquip(e, key));
    });
    // 사역마: 이름과 고른 능력. 동물 동료는 가져오기 모듈만으로는 들어가지 않는다
    const familiars = [];
    (st.pets || []).forEach(p => {
      if (!p) return;
      if (!p.isFamiliar) { warn.push('동물 동료는 내보내지 않습니다: ' + (p.name || '')); return; }
      const ab = [];
      const FA = (typeof FAMILIAR_ABILITIES !== 'undefined') ? FAMILIAR_ABILITIES : [];
      const abEn = (id, nm) => { const a = FA.find(x => x.id === id); let info = null; try { info = (typeof PF2eClass !== 'undefined' && PF2eClass.familiarAbility) ? PF2eClass.familiarAbility(id) : null; } catch (e2) {}
        return (a && a.en) || (info && (info.name_en || info.en)) || enOf(nm) || ''; };
      if (p.patronAbility) { const n = abEn(p.patronAbility.slug, p.patronAbility.name); if (n) ab.push(n); }
      (p.featGrantedAbilities || []).forEach(g => { const n = abEn(g.slug, g.name); if (n) ab.push(n); });
      (p.familiarAbilities || []).forEach(id => { const n = abEn(id, ''); if (n) ab.push(n); else warn.push('영문명을 찾지 못한 사역마 능력: ' + id); });
      familiars.push({ name: String(p.name || '').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim(), abilities: ab.filter((x, i, all) => all.indexOf(x) === i) });
    });
    // 제조법
    const formulas = [];
    (st.formulas || []).forEach(f => {
      if (!f || !f.name) return;
      const n = itemEn({ name: f.name });
      if (n) { if (!formulas.includes(n)) formulas.push(n); } else warn.push('영문명을 찾지 못한 제조법: ' + f.name);
    });

    // 주문
    const casting = { tradition: '', type: '', perDay: [], spells: {}, prepared: {}, focus: { cantrips: [], spells: [] }, innate: [], focusPoints: int(val('fp-max')) };
    const trad = String((data.spell || {}).tradition || '').toLowerCase();
    if (TRADS.includes(trad)) casting.tradition = trad;
    casting.type = (String((data.spell || {}).type || '').toLowerCase() === 'spontaneous') ? 'spontaneous' : 'prepared';
    const add = (map, lvl, name) => { if (!name) return; (map[lvl] = map[lvl] || []).push(name); };
    const sp = st.spells || {};
    (sp.cantrip || []).forEach(s => add(casting.spells, 0, spellEn(s)));
    (sp.known || []).forEach(s => add(casting.spells, int(s.rank) || 1, spellEn(s)));
    Object.keys(st.preparedSpells || {}).forEach(k => {
      const lvl = /^\d+$/.test(k) ? int(k) : (k === 'cantrip' ? 0 : null);
      if (lvl == null) return;
      (st.preparedSpells[k] || []).forEach(n => { const e2 = spellEn(n); if (e2) { add(casting.prepared, lvl, e2); if (!(casting.spells[lvl] || []).includes(e2)) add(casting.spells, lvl, e2); } });
    });
    (sp.focus || []).forEach(s => {
      const name = spellEn(s); if (!name) return;
      let isCantrip = false; try { const d = PF2eSpell.getSpellLegacy(s.id || name); isCantrip = !!(d && d.is_cantrip); } catch (e) {}
      (isCantrip ? casting.focus.cantrips : casting.focus.spells).push(name);
    });
    const TRAD_KO = { '비전': 'arcane', '신성': 'divine', '오컬트': 'occult', '원시': 'primal' };
    (sp.innate || []).forEach(s => {
      const name = spellEn(s); if (!name) { warn.push('영문명을 찾지 못한 선천 주문: ' + (s && s.name)); return; }
      const t = String(s.tradition || '').trim(), tr = TRAD_KO[t] || (TRADS.includes(t.toLowerCase()) ? t.toLowerCase() : '');
      let isCantrip = s.type === 'cantrip'; try { const d = PF2eSpell.getSpellLegacy(s.id || name); if (d && d.is_cantrip) isCantrip = true; } catch (e) {}
      casting.innate.push({ name, tradition: tr, cantrip: isCantrip, rank: isCantrip ? 0 : (int(s.rank) || 1), uses: s.uses || '' });
    });
    // 둘째 시전 항목(주문 시전 헌신): 슬롯 수·능력치는 코어에서, 적어 둔 주문은 state.extraCasters 에서
    casting.extra = [];
    const cmain = (typeof castMain === 'function') ? castMain() : null;
    ((S && Array.isArray(S.casting)) ? S.casting : []).filter(c => c.source === 'archetype' && c !== cmain).forEach(c => {
      const d = (st.extraCasters || {})[c.name] || {}; let cen = c.name; try { const cd = PF2eData.get('classes', c.name); if (cd) cen = cd.name_en || cd.name; } catch (e) {}
      const perDay = [int(c.cantrips)]; for (let r = 1; r <= 10; r++) perDay.push(int((c.slots || {})[r]));
      const spells = {}, prepared = {};
      (d.cantrips || []).slice(0, perDay[0]).forEach(x => { if (x) add(spells, 0, spellEn(x)); });
      Object.keys(d.slots || {}).forEach(k => { const r = int(k); (d.slots[k] || []).slice(0, perDay[r] || 0).forEach(x => { if (!x) return; const n = spellEn(x); if (!n) return; if (c.type !== 'spontaneous') add(prepared, r, n); if (!(spells[r] || []).includes(n)) add(spells, r, n); }); });
      if (!c.tradition) { warn.push(cen + ' 헌신의 주문 전통이 정해지지 않아 그 주문은 내보내지 않습니다.'); return; }
      casting.extra.push({ name: 'Archetype ' + cen, tradition: c.tradition, type: c.type === 'spontaneous' ? 'spontaneous' : 'prepared', ability: c.ability, rank: int(c.rank), perDay, spells, prepared });
    });
    const ci = S && Array.isArray(S.casting) ? S.casting.find(c => c.source === 'innate') : null;
    casting.innateRank = ci ? int(ci.rank) || 1 : 1;
    for (let r = 0; r <= 10; r++) {
      if (r === 0) { casting.perDay.push(casting.tradition ? int(st.cantripSlots) || 5 : 0); continue; }
      const v = (st.spellSlots || {})[r];
      casting.perDay.push(typeof v === 'object' && v ? int(v.max) : int(v));
    }
    if (casting.innate.some(x => !x.tradition)) warn.push('전통이 적히지 않은 선천 주문은 ' + (casting.tradition ? '클래스의 전통' : '비전') + '으로 내보냅니다: ' + casting.innate.filter(x => !x.tradition).map(x => x.name).join(', '));
    if (casting.innate.some(x => !x.cantrip && x.uses && !/하루 1회/.test(x.uses))) warn.push('선천 주문의 사용 횟수는 내보내지 않습니다. Foundry에서 하루 1회로 들어가니 다른 것은 직접 고쳐 주세요.');

    const cur = data.currency || {};
    return {
      name: (val('f-name') || '').trim() || '이름 없는 캐릭터', level,
      cls: cls ? { id: cls.id, en: en(cls), hp: int(cls.hp) } : null,
      ancestry: anc ? { id: anc.id, en: en(anc), hp: int(anc.hp) } : null,
      heritage: her ? { id: her.id, en: en(her) } : null,
      background: bg ? { id: bg.id, en: en(bg) } : null,
      subclass: sub ? { id: sub.id, en: subclassEn(sub, cls) } : null,
      deity: deity ? { id: deity.id, en: en(deity) } : null,
      divineFont: st.divineFont || null, sanctification: st.sanctification || null,
      featureChoices: Object.keys(st.classFeatureChoices || {}).map(k => st.classFeatureChoices[k]).filter(Boolean)
        .concat(st.championBlessing ? [st.championBlessing] : []).concat(st.bloodlineExemplar ? [st.bloodlineExemplar] : []),
      chosenFeatures, choiceAnswers,
      size: st.size || '', keyAbility, abilities,
      boosts: { ancFixed: b.ancFixed || [], ancFree: b.ancFree || [], ancFlaw: b.ancFlaw || [], bg: b.bg || [], cls: b.cls || null,
        levels: { 1: b.lv1 || [], 5: b.lv5 || [], 10: b.lv10 || [], 15: b.lv15 || [], 20: b.lv20 || [] } },
      hpMax: int(val('hp-max')), speed: int(val('speed')),
      profs, skills, lores, feats, granted,
      languages: (st.languages || []).slice(),
      weapons, armor, gear, containers, familiars, formulas,
      money: { pp: int(cur.pp), gp: int(cur.gp), sp: int(cur.sp), cp: int(cur.cp) },
      casting, warnings: warn,
    };
  }

  // ═══ 2. 중립 자료 → Pathbuilder 형식 (순수) ═══
  const SIZE = { tiny: 0, small: 1, medium: 2, large: 3, '초소형': 0, '소형': 1, '중형': 2, '대형': 3 };
  const SIZE_NAME = ['Tiny', 'Small', 'Medium', 'Large'];
  function choiceLabel(c) {
    if (c == null || c === '') return null;
    const s = String(c);
    if (SKILL_IDS.includes(s) || ATTRS.includes(s) || TRADS.includes(s)) return cap(s);
    const f = featById(s); if (f && f.name_en) return f.name_en;
    return enOf(s) || s;
  }
  const extra = (e) => { const o = {}; ['spells', 'used', 'ko'].forEach(k => { if (e[k] != null) o[k] = e[k]; }); return Object.keys(o).length ? o : null; };
  function toPathbuilder(s) {
    const lv = s.level;
    const size = SIZE[String(s.size || '').toLowerCase()] != null ? SIZE[String(s.size || '').toLowerCase()] : 2;
    const ab = {};
    ATTRS.forEach(a => { const m = s.abilities[a] || { mod: 0 }; ab[a] = 10 + m.mod * 2 + (m.partial ? 1 : 0); });
    const up = (arr) => (arr || []).filter(Boolean).map(cap);
    const levelled = {};
    Object.keys(s.boosts.levels).forEach(L => { if (int(L) <= lv && (s.boosts.levels[L] || []).length) levelled[L] = up(s.boosts.levels[L]); });
    ab.breakdown = { ancestryFree: up(s.boosts.ancFree), ancestryBoosts: up(s.boosts.ancFixed), ancestryFlaws: up(s.boosts.ancFlaw),
      backgroundBoosts: up(s.boosts.bg), classBoosts: s.boosts.cls ? [cap(s.boosts.cls)] : [], mapLevelledBoosts: levelled };

    const conMod = (s.abilities.con || { mod: 0 }).mod;
    const baseHp = (s.ancestry ? s.ancestry.hp : 0) + ((s.cls ? s.cls.hp : 0) + conMod) * lv;
    const prof = Object.assign({}, s.profs); delete prof.spell;
    TRADS.forEach(t => { prof['casting' + cap(t)] = (s.casting.tradition === t) ? s.profs.spell : 0; });
    Object.assign(prof, s.skills);

    const feats = s.feats.map(f => {
      const row = [f.name, f.extra != null ? f.extra : choiceLabel(f.choice), f.type, f.level];
      if (f.type !== 'Awarded Feat') {
        const who = f.type === 'Ancestry Feat' ? (s.ancestry ? s.ancestry.en : 'Ancestry') : f.type === 'Class Feat' || f.type === 'Archetype Feat' ? (s.cls ? s.cls.en : 'Class') : f.type.replace(' Feat', '');
        row.push(who + ' Feat ' + f.level, 'standardChoice', null);
      }
      return row;
    });
    // 다른 재주의 선택으로 고른 재주: Pathbuilder가 적는 방식대로 "그 재주의 선택"임을 붙인다(가져오는 쪽이 이것으로 선택을 채운다)
    s.feats.forEach((f, i) => {
      if (!f.parent) return;
      const pi = s.feats.findIndex(x => x.name === f.parent && !x.parent);
      feats[i].push(f.parent, 'childChoice', (pi >= 0 && feats[pi].length >= 7) ? feats[pi][4] : null);
    });

    const specials = [];
    if (s.subclass && s.subclass.en) specials.push(s.subclass.en);
    if (s.divineFont) specials.push(s.divineFont === 'heal' ? 'Healing Font' : 'Harmful Font');
    if (s.sanctification) specials.push(s.sanctification === 'holy' ? 'Holy' : 'Unholy');
    (s.featureChoices || []).forEach(c => { const l = choiceLabel(c); if (l && !specials.includes(l)) specials.push(l); });
    (s.chosenFeatures || []).forEach(l => { if (l && !specials.includes(l)) specials.push(l); });
    { const had = specials.slice(), seen = {}; (s.choiceAnswers || []).forEach(l => { if (!l) return; seen[l] = (seen[l] || 0) + 1; if (seen[l] > 1 || !had.includes(l)) specials.push(l); }); }

    const casters = [];
    const lists = (map) => Object.keys(map).map(k => ({ spellLevel: int(k), list: map[k].slice() })).sort((a, b) => a.spellLevel - b.spellLevel);
    // 계산 코어의 시전 항목이 있으면 능력치·전통·숙련을 거기서 가져온다(주문 시전 헌신, 집중 주문만 쓰는 클래스 포함)
    const cm = (typeof castMain === 'function') ? castMain() : null, cf = (typeof castFocus === 'function') ? castFocus() : null;
    const mTrad = (cm && cm.tradition) || s.casting.tradition;
    if (mTrad && s.cls && (cm || s.casting.tradition)) {
      let cname = s.cls.en;
      if (cm && cm.source === 'archetype') { let en = cm.name; try { const d = PF2eData.get('classes', cm.name); if (d) en = d.name_en || d.name; } catch (e) {} cname = 'Archetype ' + en; }
      casters.push({ name: cname, magicTradition: mTrad, spellcastingType: (cm && cm.type) || s.casting.type, ability: (cm && cm.ability) || s.keyAbility, proficiency: cm ? cm.rank * 2 : s.profs.spell,
        focusPoints: 0, innate: false, perDay: s.casting.perDay.slice(), spells: lists(s.casting.spells), prepared: lists(s.casting.prepared), blendedSpells: [] });
    }
    (s.casting.extra || []).forEach(x => {
      casters.push({ name: x.name, magicTradition: x.tradition, spellcastingType: x.type, ability: x.ability, proficiency: x.rank * 2,
        focusPoints: 0, innate: false, perDay: x.perDay.slice(), spells: lists(x.spells), prepared: lists(x.prepared), blendedSpells: [] });
    });
    // 선천 주문: 전통마다 선천 시전 항목 하나. 능력치는 매력, 숙련은 코어가 계산한 값(주문시전 숙련이 없으면 숙련)
    const innByTrad = {};
    (s.casting.innate || []).forEach(x => { const t = x.tradition || s.casting.tradition || 'arcane'; (innByTrad[t] = innByTrad[t] || {}); (innByTrad[t][x.rank] = innByTrad[t][x.rank] || []).push(x.name); });
    Object.keys(innByTrad).forEach(t => {
      casters.push({ name: cap(t) + ' Innate Spells', magicTradition: t, spellcastingType: 'innate', ability: 'cha', proficiency: (s.casting.innateRank || 1) * 2,
        focusPoints: 0, innate: true, perDay: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], spells: lists(innByTrad[t]), prepared: [], blendedSpells: [] });
    });
    const focus = {};
    if (s.casting.focus.cantrips.length || s.casting.focus.spells.length) {
      const t = (cf && cf.tradition) || mTrad || 'divine', fk = (cf && cf.ability) || s.keyAbility || 'cha';
      focus[t] = {}; focus[t][fk] = { abilityBonus: (s.abilities[fk] || { mod: 0 }).mod, proficiency: cf ? cf.rank * 2 : (s.profs.spell || 2), itemBonus: 0,
        focusCantrips: s.casting.focus.cantrips.slice(), focusSpells: s.casting.focus.spells.slice() };
    }

    return {
      name: s.name, class: s.cls ? s.cls.en : '', dualClass: null, level: lv,
      ancestry: s.ancestry ? s.ancestry.en : '', heritage: s.heritage ? s.heritage.en : '', background: s.background ? s.background.en : '',
      alignment: 'N', gender: 'Not set', age: 'Not set', deity: s.deity ? s.deity.en : 'Not set',
      size, sizeName: SIZE_NAME[size], keyability: s.keyAbility,
      languages: s.languages.map(cap), rituals: ((typeof state !== 'undefined' && state.rituals) || []).map(spellEn).filter(Boolean), resistances: [], inventorMods: [],
      abilities: ab,
      attributes: { ancestryhp: s.ancestry ? s.ancestry.hp : 0, classhp: s.cls ? s.cls.hp : 0, bonushp: Math.max(0, s.hpMax - baseHp), bonushpPerLevel: 0, speed: s.speed, speedBonus: 0 },
      proficiencies: prof, mods: {},
      feats, specials,
      lores: s.lores.map(l => [l.name, l.rank]),
      equipmentContainers: Object.fromEntries((s.containers || []).map(c => [c.key, { containerName: c.name, bagOfHolding: !!c.ignoreBulk, backpack: /backpack/i.test(c.name) }])),
      equipment: s.gear.map(e => { const row = e.container ? [e.name, e.qty, e.container] : e.invested ? [e.name, e.qty, 'Invested'] : [e.name, e.qty], x = extra(e); if (x) { if (row.length < 3) row.push(null); row.push(x); } return row; }),
      specificProficiencies: { trained: [], expert: [], master: [], legendary: [] },
      weapons: s.weapons.map(w => ({ name: w.name, qty: w.qty, prof: w.prof, die: w.die, pot: w.pot, str: w.str, mat: null, display: w.name, runes: w.runes, damageType: w.damageType, extraDamage: [], increasedDice: false, isInventor: false, ...extra(w), ...(w.container ? { container: w.container } : {}) })),
      money: s.money,
      armor: s.armor.map(a => ({ name: a.name, qty: a.qty, prof: a.prof, pot: a.pot, res: a.res, mat: null, display: a.name, worn: a.worn, runes: a.runes, ...extra(a), ...(a.container ? { container: a.container } : {}) })),
      spellCasters: casters, focusPoints: s.casting.focusPoints, focus,
      formula: (s.formulas || []).length ? [{ type: 'other', known: s.formulas.slice() }] : [],
      pets: [], familiars: (s.familiars || []).map(f => ({ type: 'Familiar', name: f.name ? 'Familiar (' + f.name + ')' : 'Familiar', specific: null, abilities: f.abilities.slice() })),
    };
  }

  // ═══ 3. 내보내기 ═══
  function build() {
    const snap = snapshot();
    const ver = (document.querySelector('script[src*="cs_export.js"]') || { src: '' }).src.split('?v=')[1] || '';
    return { json: { success: true, build: toPathbuilder(snap), pathforge: { version: ver, exportedAt: new Date().toISOString(), granted: snap.granted.map(x => x.slug || x.name), warnings: snap.warnings } }, warnings: snap.warnings, snapshot: snap };
  }
  function download() {
    try {
      if (typeof catalogsReady === 'function' && !catalogsReady()) { PFUI.notice('내보내기', '자료를 불러오는 중입니다. 잠시 뒤에 다시 눌러 주세요.'); return; }
      const out = build();
      if (!out.json.build.class || !out.json.build.ancestry) { PFUI.notice('내보내기', '혈통과 클래스를 먼저 골라 주세요.'); return; }
      const blob = new Blob([JSON.stringify(out.json, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pathforge_' + String(out.json.build.name).replace(/[^\w가-힣]+/g, '_') + '_foundry.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
      if (typeof closeGearMenu === 'function') closeGearMenu();
      const head = 'Foundry용 파일을 받았습니다.\n\nFoundry에서 캐릭터 시트를 열고 위쪽의 망치 단추(Pathforge Importer) → ‘파일’에서 이 파일을 고르면 됩니다.';
      PFUI.notice('Foundry용 파일', out.warnings.length ? head + '\n\n확인할 점\n- ' + out.warnings.join('\n- ') : head);
    } catch (e) { PFUI.notice('내보내기 실패', e.message); }
  }

  root.PFExport = { runeKey, snapshot, toPathbuilder, build, download, _enOf: enOf };
})(typeof window !== 'undefined' ? window : globalThis);
