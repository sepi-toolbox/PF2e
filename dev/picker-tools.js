// 고르는 창 공용 도구 줄: 검색, 필터, 정렬, 개수. 모든 고르는 창이 이것 하나를 쓴다.
//   PickerTools.open(종류, 다시그리기, {skip:[안 쓸 필터], q:검색도 여기서})  창을 열 때
//   PickerTools.run(항목들)  목록을 그리기 직전: 걸러서 정렬한 새 배열을 돌려주고 개수를 고친다
//   필터 값은 지금 목록에 실제로 있는 것만 칩으로 나온다. 정렬은 종류별로 기억하고 필터는 창을 닫으면 풀린다.
window.PickerTools = (() => {
  'use strict';
  const el = id => document.getElementById(id);
  const collator = new Intl.Collator('ko', { numeric: true });
  const ABIL = { str: '근력', dex: '민첩', con: '건강', int: '지능', wis: '지혜', cha: '매력' };
  const abil = v => ABIL[v] || v, same = v => v;
  const word = (group, v) => ((PF2eData.glossary()[group]) || {})[v] || v;
  const trait = v => PF2eData.traitKo(v);
  const doc = x => x._doc || (x.slug || x.id ? PF2eData.ref('equipment', x.slug || x.id) : null);
  const sys = x => (doc(x) || {}).system || {};
  const name = x => String(x.name_ko || x.name || '').replace(/<[^>]*>/g, '');
  const skills = () => (typeof SKILLS !== 'undefined' ? SKILLS.filter(s => !s.isLore) : []);
  const skill = v => (skills().find(s => s.id === v) || {}).name || v;
  const traits = x => x.traitSlugs || ((sys(x).traits || {}).value) || [];
  const RATE = { pp: 1000, gp: 100, sp: 10, cp: 1 };
  function copper(x) {      // 한 번에 사는 값(묶음 가격이면 묶음값). 값이 없으면 null
    const v = (sys(x).price || {}).value;
    if (v) return Object.keys(RATE).reduce((n, k) => n + (v[k] || 0) * RATE[k], 0);
    let n = 0, hit = false; String(x.price || '').replace(/,/g, '').replace(/([\d.]+)\s*(pp|gp|sp|cp)/g, (m, a, k) => { n += a * RATE[k]; hit = true; });
    return hit ? n : null;
  }
  const purse = () => Object.keys(RATE).reduce((n, k) => n + (Number((el('cur-' + k) || {}).value) || 0) * RATE[k], 0);
  const cost = x => { const t = x.actionType, a = x.actions; if (t === 'reaction' || t === 'free' || t === 'passive') return t; const s = String(a == null || a === '' ? (t ? 'passive' : 'long') : a); return /^[123]$/.test(s) ? s : /반응|reaction/i.test(s) ? 'reaction' : /자유|free/i.test(s) ? 'free' : /[123].*[123]/.test(s) && !/분|시간|라운드/.test(s) ? 'var' : s === 'passive' ? s : 'long'; };
  const COST = { 1: '1행동', 2: '2행동', 3: '3행동', var: '1~3행동', reaction: '반응', free: '자유 행동', passive: '행동 없음', long: '1분 이상' };
  const learnable = f => { try { return !((f.prereq_group_id || f.prerequisites) && !_checkPrereqs(f)) && !(featHasTrait(f, 'dedication', '헌신') && !canTakeDedication(f)); } catch (e) { return true; } };

  // ── 필터 ── vals: 항목이 가진 값들, name: 칩 이름, order: 칩 순서, find: 값이 많아 이름으로 찾는 묶음, on: 켜고 끄는 단추 하나, num: 최소~최대
  const RARITY = { id: 'rarity', label: '희귀도', vals: x => [x.rarity || (sys(x).traits || {}).rarity || 'common'], name: trait, order: ['common', 'uncommon', 'rare', 'unique'] };
  const TRAITS = { id: 'traits', label: '특성', vals: traits, name: trait, find: true };
  const COSTS = { id: 'cost', label: '행동', vals: x => [cost(x)], name: v => COST[v], order: ['1', '2', '3', 'var', 'reaction', 'free', 'passive', 'long'] };
  const NAME = { id: 'name', label: '이름', key: name };
  const BASE = { id: 'base', label: '기본순' };
  const spellSys = s => ((s._doc || {}).system) || {};
  const KINDS = {
    feat: { filters: [
      { id: 'can', label: '배울 수 있는 것만', on: learnable },
      { id: 'src', label: '종류', vals: f => [/^(archetype|general|skill|ancestry)$/.test(f.category) ? f.category : 'class'], name: v => ({ class: '클래스 재주', archetype: '아키타입', general: '일반 재주', skill: '기술 재주', ancestry: '혈통 재주' })[v] },
      { id: 'level', label: '레벨', vals: f => [f.feat_level], name: v => v + '레벨' }, COSTS,
      { id: 'skill', label: '필요한 기술', vals: f => ((typeof PREREQ_STRUCT !== 'undefined' && PREREQ_STRUCT[f.id]) || []).map(c => c.skill).filter(v => v && skills().some(s => s.id === v)), name: skill },
      RARITY, TRAITS],
      sorts: [{ id: 'level', label: '레벨', key: f => f.feat_level }, NAME] },
    spell: { filters: [
      { id: 'rank', label: '랭크', vals: s => [s.is_cantrip ? 0 : s.rank], name: v => v ? v + '랭크' : '캔트립' }, COSTS,
      { id: 'defense', label: '방어', vals: s => { const d = spellSys(s).defense, v = d && (d.save ? d.save.statistic : d.passive && d.passive.statistic); return s.isAttack ? ['ac'] : v ? [v] : ['none']; }, name: v => ({ ac: 'AC (공격 굴림)', fortitude: '인내', reflex: '반사', will: '의지', none: '없음' })[v] || v, order: ['ac', 'fortitude', 'reflex', 'will', 'none'] },
      { id: 'damage', label: '피해', vals: s => [...new Set(s.damageParts.map(d => d.type).filter(Boolean))], name: v => word('damageType', v) },
      { id: 'sustained', label: '유지', vals: s => [((spellSys(s).duration || {}).sustained) ? 1 : 0], name: v => v ? '유지하는 주문' : '유지하지 않는 주문' }, RARITY, TRAITS],
      sorts: [BASE, { id: 'rank', label: '랭크', key: s => s.rank }, NAME] },
    gear: { filters: [
      { id: 'afford', label: '가진 돈으로 살 수 있는 것만', on: x => { const c = copper(x); return c != null && c <= purse(); } },
      { id: 'level', label: '아이템 레벨', num: x => Number(x.level || 0) },
      { id: 'price', label: '가격(gp)', num: x => { const c = copper(x); return c == null ? null : c / 100; } },
      { id: 'group', label: '무기군과 갑옷군', vals: x => sys(x).group ? [sys(x).group] : [], name: v => { const w = word('weaponGroup', v); return w === v ? word('armorGroup', v) : w; } },
      { id: 'hands', label: '손', vals: x => { const d = doc(x), u = (sys(x).usage || {}).value; return !d || d.type !== 'weapon' ? [] : u === 'held-in-two-hands' ? [2] : u === 'held-in-one-plus-hands' ? ['1+'] : u === 'held-in-one-hand' ? [1] : []; }, name: v => ({ 1: '한손', 2: '양손', '1+': '한손 이상' })[v] },
      { id: 'damage', label: '피해', vals: x => { const d = doc(x), t = d && d.type === 'weapon' && (sys(x).damage || {}).damageType; return t ? [t] : []; }, name: v => word('damageType', v) }, RARITY, TRAITS],
      sorts: [BASE, NAME, { id: 'level', label: '레벨', key: x => Number(x.level || 0) }, { id: 'price', label: '가격', key: copper }, { id: 'bulk', label: '부피', key: x => { const b = (sys(x).bulk || {}).value; return b == null ? parseFloat(x.bulk === 'L' ? 0.1 : x.bulk) || 0 : b; } }] },
    background: { filters: [
      { id: 'boost', label: '능력치', vals: b => [...new Set([...b.boost_fixed, ...b.boost_choice].filter(v => ABIL[v]))], name: abil, order: Object.keys(ABIL) },
      { id: 'skill', label: '훈련 기술', vals: b => ((sys(b).trainedSkills || {}).value) || [], name: skill }, RARITY], sorts: [NAME] },
    ancestry: { filters: [
      { id: 'boost', label: '능력치 보너스', vals: a => [...new Set([...a.boosts, ...a.boost_choices.flat()].filter(v => ABIL[v]))], name: abil, order: Object.keys(ABIL) },
      { id: 'flaw', label: '능력치 결함', vals: a => a.flaws.filter(v => ABIL[v]), name: abil, order: Object.keys(ABIL) },
      { id: 'size', label: '크기', vals: a => [a.size], name: same }, { id: 'vision', label: '시야', vals: a => [a.vision], name: v => v === 'none' ? '보통 시야' : VISION_KO[v] || v }, RARITY],
      sorts: [NAME, { id: 'hp', label: 'HP', key: a => a.hp }, { id: 'speed', label: '이동 속도', key: a => a.speed }] },
    class: { filters: [
      { id: 'key', label: '핵심 능력치', vals: c => c.key_attrs || [], name: abil, order: Object.keys(ABIL) },
      { id: 'cast', label: '주문 시전', vals: c => [c.casting || 'none'], name: v => ({ prepared: '준비형', spontaneous: '즉흥형', none: '시전 안 함' })[v] || v }, RARITY],
      sorts: [NAME, { id: 'hp', label: 'HP', key: c => c.hp }] },
    deity: { filters: [
      { id: 'domain', label: '영역', vals: d => d.domains_ko, name: same, find: true },
      { id: 'sanct', label: '신성화', vals: d => d.sanctification.length ? d.sanctification : ['none'], name: v => ({ holy: '신성', unholy: '불경', none: '없음' })[v] || v, order: ['holy', 'unholy', 'none'] },
      { id: 'font', label: '신성 원천', vals: d => d.font, name: v => ({ heal: '치유', harm: '해악' })[v] || v },
      { id: 'skill', label: '신격 기술', vals: d => d.skill ? [d.skill] : [], name: skill },
      { id: 'weapon', label: '선호 무기', vals: d => d.weapon ? [d.weapon] : [], name: v => weaponRefHtml(v), find: true }, RARITY], sorts: [NAME] },
    heritage: { filters: [{ id: 'kind', label: '종류', vals: h => [h.ancestry == null ? 1 : 0], name: v => v ? '다재다능한 유산' : '혈통 유산' }, RARITY], sorts: [BASE, NAME] },
    choice: { filters: [{ id: 'tag', label: '분류', vals: o => o.tag ? [o.tag] : [], name: same }], sorts: [BASE, NAME] },
    condition: { filters: [{ id: 'on', label: '적용 중인 것만', on: c => !!state.conditions[c.name] }], sorts: [NAME, { id: 'en', label: '영문 이름', key: c => c.en }] },
  };

  const clean = s => String(s == null ? '' : s).normalize('NFC').toLowerCase().replace(/[\s-]+/g, '');
  // 이름(한글, 영문, 옛 이름), 특성(두 글자부터 앞이 맞을 때), extra(영역처럼 그 종류에만 있는 말)
  function match(x, q) {
    q = clean(q); if (!q) return true;
    const en = x.name_en || x.en || x.nameEn || '';
    if ([name(x), en, PF2eData.oldNameOf ? PF2eData.oldNameOf(en) : ''].some(s => clean(s).includes(q))) return true;
    if ((x.domains_ko || []).some(s => clean(s).includes(q))) return true;
    return q.length > 1 && traits(x).some(t => clean(t).startsWith(q) || clean(trait(t)).startsWith(q));
  }

  let cur = null;           // { kind, draw, defs, sorts, sel:{id:Set|true|[min,max]}, sort, dir, panel, items, find:{} }
  const load = () => { try { return JSON.parse(localStorage.getItem('pf-picker-sort') || '{}') || {}; } catch (e) { return {}; } };
  const query = () => (el('modal-search') || {}).value || '';
  function open(kind, draw, o) {
    const K = KINDS[kind], host = el('picker-tools'); if (!K || !host) return close();
    const skip = (o && o.skip) || [], [s, d] = load()[kind] || [];
    cur = { kind, draw, defs: K.filters.filter(f => !skip.includes(f.id)), sorts: K.sorts, sel: {}, sort: K.sorts.some(x => x.id === s) ? s : K.sorts[0].id, dir: d === -1 ? -1 : 1, panel: '', items: [], find: {} };
    const s0 = el('modal-search'); if (s0) { s0.style.display = ''; s0.placeholder = kind === 'choice' || kind === 'condition' ? '이름 검색' : kind === 'deity' ? '이름과 영역 검색' : '이름과 특성 검색'; }
    host.hidden = false; paint();
  }
  function close() { cur = null; const h = el('picker-tools'); if (h) { h.hidden = true; h.replaceChildren(); } }
  const active = d => { const s = cur.sel[d.id]; return s === true || (Array.isArray(s) ? s.some(v => v != null) : !!(s && s.size)); };
  const count = () => cur.defs.filter(active).length;
  function pass(x, but) {
    return cur.defs.every(d => {
      if (d === but || !active(d)) return true;
      const s = cur.sel[d.id];
      if (d.on) return d.on(x);
      if (d.num) { const n = d.num(x); return n != null && (s[0] == null || n >= s[0]) && (s[1] == null || n <= s[1]); }
      return d.vals(x).some(v => s.has(String(v)));
    });
  }
  const natural = () => !cur || cur.sort === 'base' && cur.dir === 1;      // 창이 원래 정한 순서 그대로인가(묶음 머리말을 써도 되는가)
  function run(items, but) {
    if (!cur) return items;
    cur.items = items; let out = count() ? items.filter(x => pass(x)) : items.slice();
    const s = cur.sorts.find(x => x.id === cur.sort);
    if (s.key) {
      const rows = out.map(x => [s.key(x), name(x), x]), num = v => typeof v === 'number';
      rows.sort((a, b) => (a[0] == null) - (b[0] == null) || (num(a[0]) && num(b[0]) ? a[0] - b[0] : collator.compare(a[0], b[0])) * cur.dir || collator.compare(a[1], b[1]));
      out = rows.map(r => r[2]);
    } else if (cur.dir === -1) out.reverse();
    paint(out.length); return out;
  }
  function refresh() { const p = el('picker-tools').querySelector('.pt-panel'), top = p ? p.scrollTop : 0; cur.draw(); const n = el('picker-tools').querySelector('.pt-panel'); if (n) n.scrollTop = top; }
  function reset() { if (!cur) return; cur.sel = {}; cur.find = {}; refresh(); }

  // ── 그리기 ──
  function btn(text, cls, fn, pressed) { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; if (pressed != null) b.setAttribute('aria-pressed', String(!!pressed)); b.onclick = e => { e.stopPropagation(); fn(); }; return b; }
  function iconBtn(icon, label, cls, fn) { const b = btn('', 'pt-btn ' + cls, fn); b.title = label; b.setAttribute('aria-label', label); b.append(PFUI.iconNode(icon)); return b; }
  function box(cls, ...kids) { const d = document.createElement('div'); d.className = cls; d.append(...kids); return d; }
  function toggle(d, v) { if (d.on) { if (cur.sel[d.id]) delete cur.sel[d.id]; else cur.sel[d.id] = true; } else { const s = cur.sel[d.id] || (cur.sel[d.id] = new Set()); if (s.has(v)) s.delete(v); else s.add(v); } refresh(); }
  function values(d) {      // 지금 목록에 있는 값과 개수(고른 값은 0개라도 남긴다)
    const m = new Map(), others = cur.defs.some(x => x !== d && active(x));
    for (const x of cur.items) if (!others || pass(x, d)) for (const v of new Set(d.vals(x))) m.set(String(v), (m.get(String(v)) || 0) + 1);
    for (const v of cur.sel[d.id] || []) if (!m.has(v)) m.set(v, 0);
    const at = v => { const i = (d.order || []).map(String).indexOf(v); return i < 0 ? 99 : i; };
    return [...m].sort((a, b) => at(a[0]) - at(b[0]) || collator.compare(d.name(a[0]), d.name(b[0])));
  }
  const label = (d, v) => String(d.name(/^\d+$/.test(v) ? +v : v));
  function group(d) {
    if (d.on) return box('pt-group', box('pt-chips', btn(d.label, 'pt-chip', () => toggle(d), active(d))));
    const g = box('pt-group', box('pt-label', d.label));
    if (d.num) {
      const s = cur.sel[d.id] || [null, null], inp = i => { const n = document.createElement('input'); n.type = 'number'; n.min = 0; n.inputMode = 'decimal'; n.placeholder = i ? '최대' : '최소'; n.setAttribute('aria-label', d.label + ' ' + n.placeholder); n.dataset.f = d.id + i; n.value = s[i] == null ? '' : s[i];
        n.oninput = () => { const a = cur.sel[d.id] || (cur.sel[d.id] = [null, null]); a[i] = n.value === '' ? null : Number(n.value); if (!active(d)) delete cur.sel[d.id]; refresh(); }; return n; };
      g.append(box('pt-range', inp(0), '~', inp(1))); return g;
    }
    let vs = values(d); if (vs.length < 2 && !active(d)) return null;
    const chips = box('pt-chips');
    const fill = () => {
      let list = vs; const f = clean(cur.find[d.id]);
      if (d.find) { const s = cur.sel[d.id]; const pop = [...vs].sort((a, b) => b[1] - a[1]); list = (f ? vs.filter(v => clean(label(d, v[0])).includes(f) || clean(v[0]).includes(f)) : pop.slice(0, 12)); if (s) list = [...vs.filter(v => s.has(v[0]) && !list.includes(v)), ...list]; }
      chips.replaceChildren(...list.map(([v, n]) => { const b = btn(label(d, v), 'pt-chip', () => toggle(d, v), cur.sel[d.id] && cur.sel[d.id].has(v)); const i = document.createElement('i'); i.textContent = n; b.append(i); return b; }));
      if (!list.length) chips.textContent = '맞는 것이 없습니다.';
    };
    if (d.find && vs.length > 12) { const n = document.createElement('input'); n.type = 'text'; n.placeholder = d.label + ' ' + vs.length + '가지에서 찾기'; n.setAttribute('aria-label', d.label + ' 찾기'); n.dataset.f = d.id + 'q'; n.value = cur.find[d.id] || ''; n.oninput = () => { cur.find[d.id] = n.value; fill(); }; g.append(n); }
    fill(); g.append(chips); return g;
  }
  function paint(shown) {
    const host = el('picker-tools'); if (!cur || !host) return;
    const focus = host.contains(document.activeElement) ? document.activeElement.dataset.f : null;
    const show = p => { cur.panel = cur.panel === p ? '' : p; paint(shown); };
    const s = cur.sorts.find(x => x.id === cur.sort), n = count(), arrow = cur.dir === 1 ? ' ↑' : ' ↓';
    const groups = cur.panel === 'filter' ? cur.defs.map(group).filter(Boolean) : [], some = n > 0 || cur.defs.some(d => d.on || d.num || values(d).length > 1);
    const bar = box('pt-bar');
    if (some) { const b = iconBtn('filter', '필터' + (n ? ' ' + n + '개 적용 중' : ''), 'pt-filter' + (n ? ' on' : ''), () => show('filter')); if (n) { const m = document.createElement('i'); m.textContent = n; b.append(m); } b.setAttribute('aria-expanded', String(cur.panel === 'filter')); bar.append(b); }
    const sb = iconBtn('sort', '정렬: ' + s.label + arrow, 'pt-sort' + (s !== cur.sorts[0] || cur.dir !== 1 ? ' on' : ''), () => show('sort')); sb.setAttribute('aria-expanded', String(cur.panel === 'sort')); bar.append(sb);
    if (shown != null) {   // 개수는 검색칸 오른쪽 안에 얹는다
      const c = document.createElement('span'); c.className = 'pt-count'; c.textContent = shown.toLocaleString() + '개'; bar.append(c); }
    const kids = [bar];
    if (n) {
      const on = box('pt-on');
      for (const d of cur.defs.filter(active)) {
        const v = cur.sel[d.id], add = (t, fn) => { const b = btn(t, 'pt-chip', fn, true); b.setAttribute('aria-label', t + ' 필터 풀기'); b.append(' ×'); on.append(b); };
        if (d.on) add(d.label, () => toggle(d)); else if (d.num) add(d.label + ' ' + (v[0] == null ? '' : v[0]) + '~' + (v[1] == null ? '' : v[1]), () => { delete cur.sel[d.id]; refresh(); }); else for (const x of v) add(label(d, x), () => toggle(d, x));
      }
      on.append(btn('모두 풀기', 'pt-reset', reset)); kids.push(on);
    }
    if (cur.panel === 'filter') kids.push(box('pt-panel', ...(groups.length ? groups : ['이 목록에는 나눌 기준이 없습니다.'])));
    if (cur.panel === 'sort') kids.push(box('pt-panel', box('pt-chips', ...cur.sorts.map(x => btn(x.label + (x === s ? arrow : ''), 'pt-chip', () => setSort(x.id), x === s))), box('pt-label', '한 번 더 누르면 순서가 뒤집힙니다.')));
    host.replaceChildren(...kids);
    if (focus) { const f = host.querySelector(`[data-f="${focus}"]`); if (f) f.focus(); }
  }
  function setSort(id) {
    if (cur.sort === id) cur.dir = -cur.dir; else { cur.sort = id; cur.dir = 1; }
    try { const m = load(); m[cur.kind] = [cur.sort, cur.dir]; localStorage.setItem('pf-picker-sort', JSON.stringify(m)); } catch (e) {}
    refresh();
  }
  // 이미 그려 둔 줄을 keys 차례로 다시 놓고 나머지는 숨긴다(신격, 공용 선택 창)
  function arrange(box, rowOf, keys, all) {
    const keep = new Set(keys);
    for (const k of keys) { const r = rowOf(k); if (!r) continue; const d = r.nextElementSibling; r.style.display = ''; box.append(r); if (d && d.classList.contains('opt-row-detail')) box.append(d); }
    for (const k of all) if (!keep.has(k)) { const r = rowOf(k); if (!r) continue; r.style.display = 'none'; const d = r.nextElementSibling; if (d && d.classList.contains('opt-row-detail')) d.classList.remove('open'); }
  }
  return { open, close, run, match, reset, natural, arrange, query, active: () => !!(cur && count()), kind: () => cur && cur.kind };
})();
