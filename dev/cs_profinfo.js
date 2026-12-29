// ── 숙련 정보 팝업 (기술·내성·지각·클래스 난이도 클릭 시) ──
// Foundry PF2e "Proficiency Information" 팝업 미러. 시트 스탯을 클릭하면
//   ① 굴림 버튼 + 총 수정치 ② TEML 등급 + 능력치/숙련/장비/(갑옷) 분해
//   ③ 정본 한글 설명 ④ (기술만) 관련 행동 목록 ⑤ 완료.
// 대원칙: 분해는 기존 calc 헬퍼(getMod/rankBonus/getArmorPenalties/getClassKeyAttr)에서 파생,
//   기술→행동은 action_curation(PF2eAction.curatedList)의 req_skill에서 파생(하드코딩 금지).
(function () {
  'use strict';

  // 능력치 한글 약칭 (분해 컬럼 헤더용)
  const ATTR_KO = { str: '근력', dex: '민첩', con: '건강', int: '지능', wis: '지혜', cha: '매력' };

  // 내성·지각·클래스 난이도 정본 설명 (Player Core 기반, 간결)
  const STAT_DESC = {
    fort: '건강 내성은 몸을 쇠약하게 만드는 능력이나 질병의 효과를 줄여 줍니다. 건강 수정치를 사용합니다.',
    ref: '반사 내성은 위험을 재빨리 피하는 능력입니다. 민첩 수정치를 사용합니다.',
    will: '의지 내성은 정신과 의지력에 대한 공격을 견뎌 냅니다. 지혜 수정치를 사용합니다.',
    perc: '지각은 주변을 인지하는 능력으로, 모든 크리처가 가지며 감각의 한계 안에서 작동합니다. 인지에 기반한 판정을 할 때마다 지각 판정을 하며, 지혜 수정치를 사용합니다.',
    classdc: '클래스 난이도(클래스 DC)는 당신의 클래스가 부여하는 특정 능력의 난이도를 정합니다. 10 + 클래스 DC 숙련 보너스 + 클래스 핵심 능력치 수정치와 같습니다.',
  };

  // 기술 정본 설명 (Player Core 기반, 간결). 지식(lore)은 일반 설명.
  const SKILL_DESC = {
    acrobatics: '곡예는 협응과 우아함이 필요한 행동을 수행하는 능력을 나타냅니다. 탈출 기본 행동을 사용할 때 비무장 명중 대신 곡예 수정치를 쓸 수 있습니다.',
    arcana: '주문학은 비전 마법 이론과 그와 관련된 크리처, 역사, 유물에 대한 지식을 다룹니다.',
    athletics: '운동은 등반, 수영, 도약과 붙잡기, 밀기, 넘어뜨리기 같은 육체적 위업을 수행하는 능력입니다.',
    crafting: '제작은 물품을 만들고 수리하며 그 원리를 이해하고, 자원으로 소득을 올리는 능력입니다.',
    deception: '기만은 거짓말, 변장, 페인트, 주의 분산으로 상대를 오도하는 능력입니다.',
    diplomacy: '교섭은 요청, 설득, 정보 수집을 통해 사람들에게 우호적으로 영향을 주는 능력입니다.',
    intimidation: '위협은 협박과 위압으로 상대를 굴복시키거나 사기를 꺾는 능력입니다.',
    medicine: '의학은 부상을 치료하고 응급 처치를 하며 질병과 독에 대응하는 능력입니다.',
    nature: '자연학은 자연 지형, 동물, 원소, 자연 마법과 자연계에 대한 지식을 다룹니다.',
    occultism: '오컬티즘은 신비학, 기이한 존재, 철학과 오컬트 마법에 대한 지식을 다룹니다.',
    performance: '공연은 연기, 연주, 춤 등으로 청중을 사로잡는 능력입니다.',
    religion: '종교학은 신, 교리, 사후세계, 신성한 존재와 신성 마법에 대한 지식을 다룹니다.',
    society: '사회학은 사람, 역사, 법, 언어 등 문명 사회에 대한 지식을 다룹니다.',
    stealth: '은신은 들키지 않고 숨거나 이동하고 물건을 감추는 능력입니다.',
    survival: '생존은 야생에서 방향을 찾고 흔적을 추적하며 자급하는 능력입니다.',
    thievery: '도둑질은 소매치기, 자물쇠 따기, 장치 해체 등 섬세한 손재주가 필요한 행동입니다.',
  };
  const LORE_DESC = '지식은 특정 주제나 분야에 대한 전문 지식을 나타냅니다. 해당 주제와 관련된 사실을 회상할 때 사용합니다.';

  // 갑옷 판정 페널티가 적용되는 기술(근력/민첩 기반)
  function _hasArmorPen(attr) { return attr === 'str' || attr === 'dex'; }

  // #val-* / #sk-val-* 텍스트(권위 있는 총합)에서 숫자 추출
  function _valNum(id) {
    const el = document.getElementById(id);
    return el ? (parseInt(el.textContent) || 0) : 0;
  }
  function _rankOf(selId) { return parseInt(document.getElementById(selId)?.value || 0) || 0; }
  function _fmt(n) { return (n >= 0 ? '+' : '') + n; }

  // 기술 관련 행동을 action_curation(req_skill)에서 파생
  function _skillActions(skillId) {
    if (typeof PF2eAction === 'undefined' || !PF2eAction.curatedList) return [];
    return PF2eAction.curatedList()
      .filter(a => a.req_skill === skillId)
      .map(a => ({ name: a.name_ko || a.name_en || a.id, cost: a.cost, rank: a.req_rank || 0, slug: a.id }));
  }

  // 스탯 종류별 팝업 설정 조립
  function buildProfInfoConfig(kind, id) {
    const lv = (typeof getLevel === 'function') ? getLevel() : 1;
    if (kind === 'skill' && id?.startsWith('lore-val-')) {
      const lore = PFBridge.current()?.lores?.[Number(id.slice('lore-val-'.length))];
      if (!lore) return null;
      const label = lore.name || '지식';
      return {
        title: '지식', label: _esc(label), rank: lore.rank * 2, mod: lore.value, _lore: lore,
        cols: [{h: ATTR_KO[lore.ability || 'int'], v: 0}, {h: '숙련', v: 0}, {h: '장비', v: 0}],
        desc: LORE_DESC, actions: null, roll: { category: 'skill', label, mod: lore.value },
      };
    }
    if (kind === 'skill') {
      const sk = (typeof SKILLS !== 'undefined') ? SKILLS.find(s => s.id === id) : null;
      if (!sk) return null;
      const attr = sk.attr;
      const rank = _rankOf('sk-prof-' + id);
      const abilityMod = (typeof getMod === 'function') ? getMod(attr) : 0;
      const profB = (typeof rankBonus === 'function') ? rankBonus(rank, lv) : 0;
      const armor = _hasArmorPen(attr) && typeof getArmorPenalties === 'function' ? getArmorPenalties().check : 0;
      const total = _valNum('sk-val-' + id);
      const cols = [{ h: ATTR_KO[attr] || attr.toUpperCase(), v: abilityMod }, { h: '숙련', v: profB }, { h: '장비', v: 0 }];
      if (_hasArmorPen(attr)) cols.push({ h: '갑옷', v: armor });
      return {
        title: sk.name, label: sk.name, mod: total, rank, cols,
        desc: sk.isLore ? LORE_DESC : (SKILL_DESC[id] || LORE_DESC),
        actions: _skillActions(id),
        roll: { category: 'skill', label: sk.name, mod: total },
      };
    }
    if (kind === 'save') {
      const map = { fort: ['건강 내성', 'con'], ref: ['반사 내성', 'dex'], will: ['의지 내성', 'wis'] };
      const [label, attr] = map[id] || [];
      if (!label) return null;
      const rank = _rankOf('prof-' + id);
      const abilityMod = getMod(attr), profB = rankBonus(rank, lv);
      const total = _valNum('val-' + id);
      return {
        title: '숙련 정보', label, mod: total, rank,
        cols: [{ h: ATTR_KO[attr], v: abilityMod }, { h: '숙련', v: profB }, { h: '장비', v: 0 }],
        desc: STAT_DESC[id], actions: null,
        roll: { category: 'save', label, mod: total },
      };
    }
    if (kind === 'perc') {
      const rank = _rankOf('prof-perc');
      const total = _valNum('val-perc');
      return {
        title: '숙련 정보', label: '지각', mod: total, rank,
        cols: [{ h: ATTR_KO.wis, v: getMod('wis') }, { h: '숙련', v: rankBonus(rank, lv) }, { h: '장비', v: 0 }],
        desc: STAT_DESC.perc, actions: null,
        roll: { category: 'perception', label: '지각', mod: total },
      };
    }
    if (kind === 'weapon') {
      const catKo = { simple: '단순 무기', martial: '군용 무기', advanced: '특수 무기', unarmed: '비무장 공격' }[id] || id;
      const rank = _rankOf('prof-weapon-' + id);
      const profB = rankBonus(rank, lv);
      return {
        title: '무기 숙련', label: catKo, mod: profB, rank,
        cols: [{ h: '숙련', v: profB }],
        desc: '이 무기 범주로 공격할 때 명중 굴림에 더하는 숙련 보너스입니다. 숙련되지 않으면 명중에 아무 보너스도 얻지 못합니다.\n(수련 등급: 미숙련 U, 숙련 T, 전문가 E, 달인 M, 전설 L)',
        actions: null, roll: null,
      };
    }
    if (kind === 'armor') {
      const catKo = { light: '경갑', medium: '평갑', heavy: '중갑', unarmored: '비무장' }[id] || id;
      const rank = _rankOf('prof-armor-' + id);
      const profB = rankBonus(rank, lv);
      return {
        title: '갑옷 숙련', label: catKo, mod: profB, rank,
        cols: [{ h: '숙련', v: profB }],
        desc: '이 갑옷 범주를 착용했을 때(비무장은 갑옷을 안 입었을 때) 방어 등급(AC)에 더하는 숙련 보너스입니다.\n(수련 등급: 미숙련 U, 숙련 T, 전문가 E, 달인 M, 전설 L)',
        actions: null, roll: null,
      };
    }
    if (kind === 'strike') {
      const _nat = typeof id === 'string' && id.indexOf('core:') === 0;   // 주먹·발톱 등 소지품이 아닌 공격
      const w = _nat ? { _coreStrike: id.slice(5) } : (state.weapons || [])[id]; if (!w) return null;
      const st = (typeof PFBridge !== 'undefined' && PFBridge.strikeFor) ? PFBridge.strikeFor(w) : null; if (!st) return null;
      const hit = (typeof calcWeaponHit === 'function') ? calcWeaponHit(w) : st.mod;
      let dmg = ''; try { dmg = calcWeaponDamage(w).str || ''; } catch (e) {}
      const ab = st.ability || 'str';
      return {
        title: w.name || st.name, label: '명중', mod: hit, rank: (st.rank || 0) * 2, _strike: st, _weapon: w,
        cols: [{ h: ATTR_KO[ab] || ab, v: 0 }, { h: '숙련', v: 0 }, { h: '장비', v: 0 }],
        desc: '피해 ' + dmg, actions: null,
        roll: { category: 'attack', label: (w.name || st.name) + ' 명중', mod: hit },
      };
    }
    if (kind === 'ac') {
      const st = _coreStat('ac'); if (!st) return null;
      return {
        title: '방어도', label: '방어도 (AC)', mod: st.value, plain: true, rank: (st.rank || 0) * 2,
        cols: [{ h: ATTR_KO.dex, v: 0 }, { h: '숙련', v: 0 }, { h: '장비', v: 0 }],
        desc: '공격이 나를 맞히려면 넘어야 하는 값입니다. 10 + 민첩(갑옷의 민첩 상한까지) + 입은 갑옷 범주의 숙련 + 갑옷의 보너스에, 켜져 있는 효과와 상태이상이 더해집니다.' + (st.dexCap != null ? `\n\n지금 입은 갑옷의 민첩 상한: +${st.dexCap}` : ''),
        actions: null, roll: null,
      };
    }
    if (kind === 'classdc') {
      const attr = (typeof getClassKeyAttr === 'function') ? getClassKeyAttr() : 'wis';
      const rank = _rankOf('prof-classdc');
      const dc = _valNum('val-classdc');            // 총 DC(10 포함)
      const bonus = dc - 10;                          // 굴림 수정치 = DC - 10
      const clsName = (state.selectedClass && state.selectedClass.name) || '클래스';
      return {
        title: '숙련 정보', label: clsName, mod: bonus, rank,
        cols: [{ h: ATTR_KO[attr] || attr.toUpperCase(), v: getMod(attr) }, { h: '숙련', v: rankBonus(rank, lv) }, { h: '장비', v: 0 }],
        desc: STAT_DESC.classdc + `\n\n현재 클래스 난이도(DC): ${dc}`, actions: null,
        roll: { category: 'classdc', label: clsName + ' 클래스', mod: bonus },
      };
    }
    return null;
  }

  const RANKS = [['T', 2], ['E', 4], ['M', 6], ['L', 8]];
  function _temlHtml(rank) {
    return RANKS.map(([c, rv]) =>
      `<span class="pi-teml-b${rank === rv ? ' on' : ''}">${c}</span>`).join('');
  }
  function _colsHtml(cols) {
    return cols.map(c =>
      `<div class="pi-col"><div class="pi-col-h">${c.h}</div><div class="pi-col-v">${c.v}</div></div>`).join('');
  }
  function _actionsHtml(actions) {
    if (!actions || !actions.length) return '';
    const rows = actions.map(a => {
      const glyph = (typeof getActionIcons === 'function') ? getActionIcons(a.cost) : '';
      const rankNote = a.rank >= 2 ? ' <span class="pi-act-rank">(숙련 이상)</span>' : '';
      return `<div class="pi-act" onclick="ProfInfo.toggleAction(this,'${a.slug}')">
        <span class="pi-act-name">${a.name}${rankNote}</span>
        <span class="pi-act-cost">${glyph}</span></div>`;
    }).join('');
    return `<div class="pi-card"><div class="pi-sec-h">관련 행동</div>${rows}</div>`;
  }

  function closeProfInfo() {
    const el = document.getElementById('profinfo-overlay');
    if (el) el.remove();
  }

  // 관련 행동 클릭 = 설명 인라인 펼침(카탈로그 desc)
  function toggleAction(rowEl, slug) {
    const next = rowEl.nextElementSibling;
    if (next && next.classList.contains('pi-act-detail')) { next.remove(); return; }
    document.querySelectorAll('.pi-act-detail').forEach(d => d.remove());
    let desc = '';
    if (typeof PF2eAction !== 'undefined' && PF2eAction.getActionLegacy) {
      const a = PF2eAction.getActionLegacy(slug);
      desc = (a && a.desc) || '';
    }
    const div = document.createElement('div');
    div.className = 'pi-act-detail';
    div.innerHTML = desc || '<em style="color:var(--text2);">설명 없음</em>';
    rowEl.after(div);
  }

  function _doRoll(roll) {
    closeProfInfo();
    // 팝업 안 「굴림」 = 즉시 d20 판정(상황보너스 추가 모달 없이 바로 굴림).
    if (typeof DiceRoller !== 'undefined' && DiceRoller.rollCheck) {
      DiceRoller.rollCheck(roll.mod || 0, roll.label);
    }
  }
  // Roll 버튼 onclick에서 참조할 임시 저장
  let _pendingRoll = null;

  // ── 계산 내역 (계산 코어의 수정치 목록) ──
  //   적용 중인 것과, 조건이 맞을 때만 붙는 것(상황 보너스)을 나눠 보여 준다.
  const TYPE_KO = { ability: '능력치', proficiency: '숙련', item: '아이템', circumstance: '상황', status: '상태', untyped: '' };
  const RANK_KO = ['미숙련', '숙련', '전문가', '달인', '전설'];
  function _esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }
  function _modLabel(m) {
    if (m.type === 'ability') return ATTR_KO[m.slug] || m.label;
    if (m.type === 'proficiency' && m.slug === 'proficiency') return '숙련 (' + (RANK_KO[m.rank] || '') + ')';
    return m.label || m.slug;
  }
  // 조건을 사람이 읽을 말로. 풀 수 있는 것만 풀고, 나머지는 "특정 상황".
  function _predText(pred) {
    if (!Array.isArray(pred) || !pred.length) return '';
    const out = [];
    const cond = slug => { const c = (typeof CONDITIONS_DATA !== 'undefined') ? CONDITIONS_DATA.find(x => x && x.id === slug) : null; return c ? c.name : slug; };
    const trait = t => { try { const g = (typeof PF2eData !== 'undefined' && PF2eData.glossary) ? PF2eData.glossary() : null; return (g && g.traits && g.traits[t]) || t; } catch (e) { return t; } };
    for (const p of pred) {
      if (typeof p !== 'string') continue;
      let m;
      if ((m = /^action:([a-z0-9-]+)$/.exec(p))) { const a = (typeof PF2eAction !== 'undefined' && PF2eAction.getActionLegacy) ? PF2eAction.getActionLegacy(m[1]) : null; out.push('‘' + ((a && (a.name_ko || a.name)) || m[1]) + '’ 때'); }
      else if ((m = /^target:condition:([a-z-]+)$/.exec(p))) out.push('대상이 ' + cond(m[1]) + ' 상태일 때');
      else if ((m = /^self:condition:([a-z-]+)$/.exec(p))) out.push(cond(m[1]) + ' 상태일 때');
      else if ((m = /^(?:item|origin):trait:([a-z0-9-]+)$/.exec(p))) out.push(trait(m[1]) + ' 특성에 대해');
      else if ((m = /^target:trait:([a-z0-9-]+)$/.exec(p))) out.push(trait(m[1]) + ' 대상에게');
    }
    return out.slice(0, 2).join(', ');
  }
  function _modsCard(st) {
    if (!st || !Array.isArray(st.mods) || !st.mods.length) return '';
    const row = (m, dim, note, pick) => `<div class="pi-mod${dim ? ' off' : ''}${pick != null ? ' pick' : ''}"${pick != null ? ` data-pick="${pick}" onclick="ProfInfo.pick(${pick})"` : ''}><span class="pi-mod-n">${pick != null ? '<span class="pi-mod-c"></span>' : ''}${_esc(_modLabel(m))}${TYPE_KO[m.type] && m.type !== 'ability' && !(m.type === 'proficiency' && m.slug === 'proficiency') ? ` <span class="pi-mod-t">${TYPE_KO[m.type]}</span>` : ''}${note ? ` <span class="pi-mod-w">${_esc(note)}</span>` : ''}</span><span class="pi-mod-v">${_fmt(m.value)}</span></div>`;
    const on = st.mods.filter(m => m.enabled && m.value !== 0 || (m.enabled && (m.type === 'ability' || m.slug === 'proficiency')));
    const seen = new Set(), off = [];
    for (const m of st.mods) {
      if (m.enabled || !m.value) continue;
      const k = m.slug + '|' + m.value + '|' + m.why; if (seen.has(k)) continue; seen.add(k);
      let note = '';
      if (m.why === 'predicate') note = _predText(m.pred) || '특정 상황에서';
      else if (m.why === 'stacking') note = '같은 종류의 더 큰 값이 적용됨';
      else if (m.why === 'strength') note = '근력이 충분해 무시';
      else if (String(m.why || '').startsWith('suppressed')) note = '다른 효과가 막음';
      off.push(row(m, true, note, m.why === 'predicate' ? st.mods.indexOf(m) : null));
    }
    let html = '<div class="pi-card"><div class="pi-sec-h">계산 내역</div>' + on.map(m => row(m, false)).join('');
    if (off.length) html += '<div class="pi-sec-h" style="margin-top:10px;">지금은 빠진 것: 해당하는 상황이면 눌러서 더하세요</div>' + off.join('');
    return html + '</div>';
  }
  // 타격의 피해 내역: 늘 붙는 것 + 조건이 맞을 때만 붙는 주사위(암습 등)
  function _damageCard(st, line, w) {
    const d = st.damage || {}; const dt = t => { try { return (typeof PF2eEquip !== 'undefined' && PF2eEquip.damageTypeKo) ? PF2eEquip.damageTypeKo(t) : t; } catch (e) { return t; } };
    const CAT = { precision: '정밀', splash: '방사', persistent: '지속' };
    let html = `<div class="pi-card"><div class="pi-sec-h">피해</div><div class="pi-mod"><span class="pi-mod-n">${_esc(line.replace(/^피해\s*/, ''))}</span></div>`;
    html += `<div class="pi-mod"><span class="pi-mod-n">무기 주사위</span><span class="pi-mod-v">${d.dice || 0}${_esc(d.die || '')}</span></div>`;
    for (const m of (d.mods || [])) if (m.enabled && m.value) html += `<div class="pi-mod"><span class="pi-mod-n">${_esc(_modLabel(m))}</span><span class="pi-mod-v">${_fmt(m.value)}</span></div>`;
    for (const x of (d.extraDice || [])) html += `<div class="pi-mod"><span class="pi-mod-n">${_esc(x.source || '추가 주사위')}${x.critical === true ? ' <span class="pi-mod-w">치명타 때</span>' : ''}</span><span class="pi-mod-v">+${x.n}${_esc(x.die || '')}${x.category && CAT[x.category] ? ' ' + CAT[x.category] : ''}${x.type ? ' ' + _esc(dt(x.type)) : ''}</span></div>`;
    const runes = w && typeof weaponRuneDamage === 'function' ? weaponRuneDamage(w) : [];
    const runeRow = r => `<div class="pi-mod${r.when ? ' off' : ''}"><span class="pi-mod-n">${_esc(r.name)}${r.when ? ` <span class="pi-mod-w">${_esc(r.when)}</span>` : ''}</span><span class="pi-mod-v">+${_esc(r.dice)}${r.persistent ? ' 지속' : ''} ${_esc(dt(r.type))}</span></div>`;
    html += runes.filter(r => !r.when).map(runeRow).join('');
    const seen = new Set(), cond = runes.filter(r => r.when).map(runeRow);
    for (const x of (d.condDice || [])) { const k = x.source + '|' + x.n + x.die; if (seen.has(k)) continue; seen.add(k);
      cond.push(`<div class="pi-mod off"><span class="pi-mod-n">${_esc(x.sourceName || x.source)} <span class="pi-mod-w">${_esc(_predText(x.pred) || '조건이 맞을 때')}</span></span><span class="pi-mod-v">+${x.n}${_esc(x.die || '')}${x.category && CAT[x.category] ? ' ' + CAT[x.category] : ''}${x.type ? ' ' + _esc(dt(x.type)) : ''}</span></div>`); }
    for (const m of (d.mods || [])) { if (m.enabled || !m.value || m.why !== 'predicate') continue; const k = 'm' + m.slug + m.value; if (seen.has(k)) continue; seen.add(k);
      cond.push(`<div class="pi-mod off"><span class="pi-mod-n">${_esc(_modLabel(m))} <span class="pi-mod-w">${_esc(_predText(m.pred) || '특정 상황에서')}</span></span><span class="pi-mod-v">${_fmt(m.value)}</span></div>`); }
    if (cond.length) html += '<div class="pi-sec-h" style="margin-top:10px;">상황에 따라 더 붙는 피해</div>' + cond.join('');
    return html + '</div>';
  }
  // ── 이번 굴림에만 더하는 것: 상황이 맞을 때만 붙는 수정치(눌러서 켬) + 임시 보너스 ──
  //   겹침 규칙(같은 종류는 큰 것 하나)은 계산 코어의 것을 그대로 쓴다.
  let _pick = null;   // { st, on:Set<index>, extra, base, plain }
  function _pickTotal(on) {
    const copy = _pick.st.mods.map((m, i) => Object.assign({}, m, { enabled: !!(m.enabled || m.why === 'stacking' || on.has(i)) }));
    return PFCore.stack(copy);
  }
  function _pickRefresh() {
    if (!_pick) return;
    const delta = (_pick.st && _pick.on.size ? _pickTotal(_pick.on) - _pickTotal(new Set()) : 0) + (_pick.extra || 0);
    const val = _pick.base + delta;
    if (_pendingRoll) _pendingRoll.mod = val;
    const ov = document.getElementById('profinfo-overlay'); if (!ov) return;
    const lab = ov.querySelector('.pi-label-v'); if (lab) { lab.textContent = _pick.plain ? val : _fmt(val); lab.classList.toggle('chg', delta !== 0); }
    ov.querySelectorAll('.pi-mod.pick').forEach(el => el.classList.toggle('on', _pick.on.has(parseInt(el.dataset.pick))));
    const ex = ov.querySelector('.pi-extra-v'); if (ex) ex.textContent = _fmt(_pick.extra || 0);
  }
  function _pickToggle(i) { if (!_pick || !_pick.st) return; if (_pick.on.has(i)) _pick.on.delete(i); else _pick.on.add(i); _pickRefresh(); }
  function _pickExtra(d) { if (!_pick) return; _pick.extra = Math.max(-20, Math.min(20, (_pick.extra || 0) + d)); _pickRefresh(); }
  function _extraHtml() {
    return '<div class="pi-card pi-extra"><span class="pi-extra-h">임시 보너스와 페널티 <span class="pi-mod-w">이번 굴림에만</span></span>'
      + '<span class="pi-extra-ctl"><button onclick="ProfInfo.extra(-1)">−</button><span class="pi-extra-v">+0</span><button onclick="ProfInfo.extra(1)">+</button></span></div>';
  }
  function _coreStat(kind, id) {
    try { return (typeof PFBridge !== 'undefined' && PFBridge.stat) ? PFBridge.stat(kind, id) : null; } catch (e) { return null; }
  }
  // 머리줄의 능력치/숙련/장비/갑옷 칸도 코어 값으로
  function _colsFromCore(cfg, st) {
    if (!st || !Array.isArray(st.mods)) return;
    const sum = f => st.mods.filter(m => m.enabled && f(m)).reduce((a, m) => a + (m.value || 0), 0);
    for (const c of cfg.cols) {
      if (c.h === '숙련') c.v = sum(m => m.type === 'proficiency');
      else if (c.h === '장비') c.v = sum(m => m.type === 'item');
      else if (c.h === '갑옷') c.v = sum(m => m.slug === 'armor-check-penalty');
      else c.v = sum(m => m.type === 'ability');
    }
  }

  function openProfInfo(kind, id) {
    const cfg = buildProfInfoConfig(kind, id);
    if (!cfg) return;
    const _st = cfg._lore || cfg._strike || ((kind === 'skill' || kind === 'save' || kind === 'perc' || kind === 'classdc' || kind === 'ac') ? _coreStat(kind, id) : null);
    _colsFromCore(cfg, _st);
    cfg.modsHtml = _modsCard(_st) + (cfg._strike ? _damageCard(cfg._strike, cfg.desc, cfg._weapon) : '');
    if (cfg._strike) cfg.desc = '';
    closeProfInfo();
    _pendingRoll = cfg.roll ? Object.assign({}, cfg.roll) : null;
    _pick = { st: (_st && Array.isArray(_st.mods) && typeof PFCore !== 'undefined' && PFCore.stack) ? _st : null, on: new Set(), extra: 0, base: cfg.mod, plain: !!cfg.plain };
    const overlay = document.createElement('div');
    overlay.id = 'profinfo-overlay';
    overlay.className = 'pi-overlay';
    overlay.onclick = function (e) { if (e.target === overlay) closeProfInfo(); };
    const descHtml = (cfg.desc || '').replace(/\n/g, '<br>');
    overlay.innerHTML = `
      <div class="pi-modal">
        <div class="pi-title">${cfg.title}</div>
        <div class="pi-card pi-head">
          ${cfg.roll ? '<button class="pi-roll" onclick="ProfInfo.roll()"><pf-icon name=die></pf-icon> <span>굴림</span></button>' : ''}
          <span class="pi-label">${cfg.label} <span class="pi-label-v">${cfg.plain ? cfg.mod : _fmt(cfg.mod)}</span></span>
          <span class="pi-teml">${_temlHtml(cfg.rank)}</span>
          <span class="pi-cols">${_colsHtml(cfg.cols)}</span>
        </div>
        ${cfg.modsHtml || ''}
        ${cfg.roll ? _extraHtml() : ''}
        ${descHtml ? `<div class="pi-card pi-desc">${descHtml}</div>` : ''}
        ${_actionsHtml(cfg.actions)}
        <button class="pi-finish" onclick="ProfInfo.close()">완료 Finished</button>
      </div>`;
    document.body.appendChild(overlay);
  }

  window.ProfInfo = {
    open: openProfInfo,
    close: closeProfInfo,
    roll: function () { if (_pendingRoll) _doRoll(_pendingRoll); },
    toggleAction: toggleAction,
    pick: _pickToggle, extra: _pickExtra,
    _build: buildProfInfoConfig, // 검증/하니스용
    modsCard: _modsCard,         // 다른 팝업(무기 등)에서도 같은 내역 표를 쓴다
  };
  // 전역 별칭(위임 핸들러에서 호출)
  window.openProfInfo = openProfInfo;
})();
