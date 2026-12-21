// ═══════════════════════════════════════════════
//  DYNAMIC LISTS
// ═══════════════════════════════════════════════

// ── FVTT 아이템 아이콘 (data/icon_map.json: scope→{id|영문명|한글명 → 상대경로}) ──
let _ICON_MAP = null;
function _loadIconMap() {
  if (_ICON_MAP) return;
  fetch('data/icon_map.json?v=0.361').then(r => r.ok ? r.json() : null).then(m => {
    if (!m) return;
    _ICON_MAP = m;
    // 이미 그려진 탭에 아이콘 소급 적용 (성장계획 코어 슬롯=클래스/혈통/배경/유산 아이콘 포함 — 누락 시 모바일에서 클래스 아이콘 안 뜨던 버그)
    ['renderEquip', 'renderWeapons', 'renderSpells', 'renderFeats', 'renderGrowthPlan'].forEach(fn => {
      try { if (typeof window[fn] === 'function') window[fn](); } catch (e) {}
    });
  }).catch(() => {});
}
function _iconRel(scope, item) {
  if (!_ICON_MAP || !item) return null;
  const m = _ICON_MAP[scope]; if (!m) return null;
  const d = item._data || item._dbData || {};
  const lc = v => v ? String(v).toLowerCase() : null;
  const cands = [d.id, item.id, lc(d.name_en), lc(item.name_en),
    lc(item.name_ko), lc(d.name_ko), lc(item.name)];
  for (const c of cands) { if (c && m[c]) return m[c]; }
  return null;
}
// 아이콘 상대경로만 반환(<img> 아닌 path) — 캔버스 등 외부 렌더용 (예: 맵 토큰 상태이상)
function iconRelPath(scope, item) {
  return _iconRel(scope, item) || _iconImgField(item) || null;
}
// 카드 앞 썸네일 HTML (없으면 빈 문자열). cls: ico-sm | ico-lg
function iconImg(scope, item, cls) {
  const rel = _iconRel(scope, item) || _iconImgField(item);   // icon_map 우선, 없으면 BASE 아이템 자체 img(FVTT 경로)
  if (!rel) return '';
  return '<img class="item-icon' + (cls ? ' ' + cls : '') + '" src="data/icons/' +
    rel.replace(/"/g, '%22') + '" loading="lazy" onerror="this.style.display=\'none\'">';
}
// BASE/FVTT 아이템은 img 필드(아이콘 경로)를 직접 보유 → icon_map 미커버분 폴백
function _iconImgField(item) {
  if (!item) return null;
  return item.img || (item._data && item._data.img) || (item._dbData && item._dbData.img) || null;
}

// ── 재화(통화) FVTT 아이콘 (PF2e treasure/currency 동전 더미) ──
const CURRENCY_ICON_REL = {
  pp: 'systems/pf2e/icons/equipment/treasure/currency/platinum-pieces.webp',
  gp: 'systems/pf2e/icons/equipment/treasure/currency/gold-pieces.webp',
  sp: 'systems/pf2e/icons/equipment/treasure/currency/silver-pieces.webp',
  cp: 'systems/pf2e/icons/equipment/treasure/currency/copper-pieces.webp',
};
const CURRENCY_LABELS = { pp: '백금', gp: '금화', sp: '은화', cp: '동화' };
// 단일 동전 아이콘 <img> (px=크기). code: pp|gp|sp|cp
function coinIcon(code, px) {
  const rel = CURRENCY_ICON_REL[(code || '').toLowerCase()];
  if (!rel) return '';
  const s = px || 16;
  const c = (code || '').toLowerCase();
  return `<img class="coin-ic" src="data/icons/${rel}" alt="${c}" title="${CURRENCY_LABELS[c] || ''} ${c.toUpperCase()}" style="width:${s}px;height:${s}px;" loading="lazy">`;
}
// 재화 입력: 불필요한 앞자리 0 제거("023"→"23", "0"·""은 유지) 후 재계산/저장
function _curInput(el) {
  if (el) el.value = el.value.replace(/^0+(?=\d)/, '');
  if (typeof recalcBulk === 'function') recalcBulk();
  if (typeof save === 'function') save();
}
// 가격 문자열("10gp","1,060gp","5sp")의 단위를 동전 아이콘으로 치환
function priceWithIcons(priceStr, px) {
  if (!priceStr || typeof priceStr !== 'string') return priceStr || '';
  return priceStr.replace(/([\d,]+)\s*(pp|gp|sp|cp)\b/gi, (m, num, den) =>
    `${num} ${coinIcon(den, px || 15)}`);
}

// 빌더 슬롯 원형 아이콘: 선택된 아이템 이미지를 원에 채움(없으면 공통 도안)
function iconCircle(scope, item, fallback) {
  const rel = _iconRel(scope, item) || _iconImgField(item);
  if (!rel) return fallback || '';
  return '<img class="slot-img" src="data/icons/' + rel.replace(/"/g, '%22') +
    '" loading="lazy" alt="" onerror="this.remove()">' + (fallback || '');
}

function addWeapon(data) {
  const d = data || {name:'',atk:'',dmg:'',traits:''};
  const id = 'w-'+Date.now();
  // Ensure rune/stow fields exist
  if (d._potency === undefined) d._potency = 0;
  if (d._striking === undefined) d._striking = 0;
  if (d._propertyRunes === undefined) d._propertyRunes = [];
  if (d._stowed === undefined) d._stowed = false;
  if (d._twoHand === undefined) d._twoHand = false;
  if (d._dropped === undefined) d._dropped = false;
  state.weapons.push({id,...d});
  renderWeapons();
}

// ── Weapon proficiency badge helpers ──
function updateWeaponProfBadge(cat) {
  const el = document.getElementById('badge-wp-'+cat);
  if (!el) return;
  const val = parseInt(document.getElementById('prof-weapon-'+cat)?.value||0);
  const map = {0:['U',''],2:['T','trained'],4:['E','expert'],6:['M','master'],8:['L','legendary']};
  const [letter,cls] = map[val]||['U',''];
  el.textContent = letter;
  el.className = 'weapon-prof-badge' + (cls?' '+cls:'');
}
function initWeaponProfBadges() {
  ['simple','martial','advanced','unarmed'].forEach(c=>updateWeaponProfBadge(c));
}

// ── Armor proficiency badge helpers ──
function updateArmorProfBadge(cat) {
  const el = document.getElementById('badge-ap-'+cat);
  if (!el) return;
  const val = parseInt(document.getElementById('prof-armor-'+cat)?.value||0);
  const map = {0:['U',''],2:['T','trained'],4:['E','expert'],6:['M','master'],8:['L','legendary']};
  const [letter,cls] = map[val]||['U',''];
  el.textContent = letter;
  el.className = 'weapon-prof-badge' + (cls?' '+cls:'');
}
function initArmorProfBadges() {
  ['light','medium','heavy','unarmored'].forEach(c=>updateArmorProfBadge(c));
}

// ── Armor category detection ──
function getArmorCategory(name) {
  if (!name) return 'unarmored';
  const armor = getArmor(name);
  if (!armor) return 'unarmored';
  // 정본 = FVTT 원본 slug(catSlug: unarmored/light/medium/heavy). 번역 드리프트 무관.
  const slug = (armor.catSlug || armor._dbData?.catSlug || '').toLowerCase();
  if (slug === 'light' || slug === 'medium' || slug === 'heavy' || slug === 'unarmored') return slug;
  // 폴백: 구 저장/레거시 한글·영문 표기
  const cat = armor.category || '';
  if (cat.includes('경갑') || cat.includes('경장') || cat.toLowerCase().includes('light')) return 'light';
  if (cat.includes('重甲') || cat.includes('중갑') || cat.includes('중량') || cat.toLowerCase().includes('heavy')) return 'heavy';
  if (cat.includes('평갑') || cat.includes('중장') || cat.toLowerCase().includes('medium')) return 'medium';
  return 'unarmored';
}

function getArmorProfSelectId() {
  const name = document.getElementById('armor-name')?.value || '';
  const cat = getArmorCategory(name);
  document.getElementById('armor-category').value = cat;
  return 'prof-armor-' + cat;
}

// ── Render Armor Card ──
function renderArmorCard() {
  const card = document.getElementById('armor-card');
  if (!card) return;
  const name = document.getElementById('armor-name')?.value || '';
  const ac = document.getElementById('armor-ac')?.value || '0';
  const dex = document.getElementById('armor-dex')?.value || '-';
  const cat = getArmorCategory(name);
  const stowed = state.armorStowed || false;
  const potency = state.armorPotency || 0;
  const resilient = state.armorResilient || 0;

  const profVal = parseInt(document.getElementById('prof-armor-'+cat)?.value||0);
  const profMap = {0:['U',''],2:['T','trained'],4:['E','expert'],6:['M','master'],8:['L','legendary']};
  const [profLetter,profCls] = profMap[profVal]||['U',''];

  const runeNames = ['','강화 +1','강화 +2','강화 +3'];
  const resNames = ['','탄력 (회피 +1)','상위 탄력 (+2)','최상 탄력 (+3)'];

  const worn = !!name;
  const displayName = worn ? name : '비무장';
  const itemBonus = worn ? (parseInt(ac) + (potency || 0)) : 0;
  const dexCap = worn ? (dex === '-' || dex === '' ? '—' : dex) : '—';
  // 착용 갑옷 아이콘 = 착용 equip 인스턴스의 _data.img (무기 카드와 동일 방식). equip 없으면 이름으로 icon_map 폴백.
  const _aEq = worn ? (_wornArmorEquipIdx() >= 0 ? state.equip[_wornArmorEquipIdx()] : { name_ko: name }) : null;
  const _aIcon = worn ? (iconImg('equipment', _aEq) || '') : '';
  card.className = 'defense-card weapon-card' + (stowed ? ' stowed' : '');
  card.innerHTML = `
    <div class="weapon-card-header">
      <button class="weapon-btn wb-roll" onclick="openArmorBrowse()">변경</button>
      <button class="weapon-btn" onclick="armorOptionsMenu(event)">옵션</button>
      <button class="weapon-btn" onclick="armorRunesPopup(event)">룬</button>
      ${worn ? `<button class="weapon-btn" onclick="toggleArmorStow()">${stowed ? '장착' : '보관'}</button>` : ''}
    </div>
    <div class="weapon-card-body">
      <div class="weapon-card-name" ${worn ? `onclick="showInfo('armor','${name.replace(/'/g, "\\'")}')"` : ''}>
        ${_aIcon}<span class="prof-rank-badge ${profCls}">${profLetter}</span> ${displayName}
        ${potency > 0 ? `<span class="wc-flag" style="color:var(--accent);">+${potency}</span>` : ''}
        ${resilient > 0 ? `<span class="wc-flag" style="color:var(--accent);">${resNames[resilient] || ''}</span>` : ''}
        ${state.armorMaterial ? `<span class="wc-flag" style="color:var(--gold,#c9a44a);">${(typeof _matKo==='function'&&_matKo(state.armorMaterial))||''}</span>` : ''}
        ${state.armorBulkOverride != null ? `<span class="wc-flag" style="color:var(--text2);">부피 ${state.armorBulkOverride===0.1?'L':state.armorBulkOverride}</span>` : ''}
      </div>
      <div class="weapon-stat-row">
        <div class="weapon-stat"><span class="stat-label">장비 보너스</span><span class="stat-val">+${itemBonus}</span></div>
        <div class="weapon-stat"><span class="stat-label">민첩 상한</span><span class="stat-val">${dexCap}</span></div>
      </div>
    </div>`;
}

function clearArmor() {
  document.getElementById('armor-name').value = '';
  document.getElementById('armor-ac').value = 0;
  document.getElementById('armor-dex').value = '-';
  document.getElementById('armor-category').value = 'unarmored';
  state.armorPotency = 0;
  state.armorResilient = 0;
  state.armorStowed = false;
  renderArmorCard();
  recalcAC();
  save();
}

function toggleArmorStow() {
  state.armorStowed = !state.armorStowed;
  renderArmorCard();
  recalcAC();
  save();
}

// showArmorRunePopup 제거됨 — 룬 아이템 부착으로 대체 (v479)

// ── Render Shield Card ──
function renderShieldCard() {
  const card = document.getElementById('shield-card');
  if (!card) return;
  const name = document.getElementById('shield-name')?.value || '';
  const ac = document.getElementById('shield-ac')?.value || '0';
  const hard = document.getElementById('shield-hard')?.value || '0';
  const hp = document.getElementById('shield-hp')?.value || '0';
  const bt = Math.floor(parseInt(hp)/2);
  const stowed = state.shieldStowed || false;

  card.className = 'defense-card weapon-card' + (stowed ? ' stowed' : '');
  if (!name) {
    card.innerHTML = `
      <div class="weapon-card-header">
        <button class="weapon-btn wb-roll" onclick="openShieldBrowse()">변경</button>
      </div>
      <div class="weapon-card-body"><div class="weapon-prof-line" style="color:var(--text2);">방패 없음</div></div>`;
    return;
  }
  const _sEq = state.equip.find(e => e._type === 'shield' && e._equipped);
  const _sTraits = (_sEq && _sEq._data && _sEq._data.traits) || [];
  const _traitHtml = _sTraits.length ? `<div class="weapon-card-traits">${_sTraits.map(t => traitTag(t)).join(' ')}</div>` : '';
  card.innerHTML = `
    <div class="weapon-card-header">
      <button class="weapon-btn wb-roll" onclick="openShieldBrowse()">변경</button>
      <button class="weapon-btn" onclick="showInfo('shield','${name.replace(/'/g, "\\'")}')">정보</button>
      <button class="weapon-btn danger" onclick="removeShield()">제거</button>
      <button class="weapon-btn" onclick="toggleShieldStow()">${stowed ? '장착' : '보관'}</button>
      <button class="weapon-btn" onclick="shieldRunesPopup(event)">룬</button>
    </div>
    <div class="weapon-card-body">
      <div class="weapon-card-name" onclick="showInfo('shield','${name.replace(/'/g, "\\'")}')">${iconImg('equipment', _sEq || { name_ko: name }) || ''}${name}</div>
      <div class="weapon-stat-row">
        <div class="weapon-stat"><span class="stat-label">방패 AC</span><span class="stat-val">+${ac}</span></div>
        <div class="weapon-stat"><span class="stat-label">경도</span><span class="stat-val">${hard}</span></div>
        <div class="weapon-stat"><span class="stat-label">HP</span><span class="stat-val">${hp}</span> <span style="font-size:10px;color:var(--text2);">(BT ${bt})</span></div>
      </div>
      ${_traitHtml}
    </div>`;
}

// ── 방어 탭: 입지 않은 갑옷·들지 않은 방패 ──
//   「갑옷 변경」「방패 변경」으로 바꾸기 전 것이나, 가져온 여벌이 여기 모인다. 눌러서 갈아입는다.
function renderSpareDefense() {
  const el = document.getElementById('spare-defense');
  if (!el) return;
  const rows = [];
  (state.equip || []).forEach((e, i) => {
    if ((e._type !== 'armor' && e._type !== 'shield') || e._equipped) return;
    rows.push({ e, i });
  });
  if (!rows.length) { el.innerHTML = ''; return; }
  el.innerHTML = '<div class="spare-def-title">여벌 갑옷 · 방패</div>' + rows.map(({ e, i }) => {
    const isArmor = e._type === 'armor';
    const can = !!e._data;
    return `<div class="spare-def-row">
      ${(typeof iconImg === 'function' && iconImg('equipment', e)) || ''}
      <span class="spare-def-name" ${can ? `onclick="showInfo('${isArmor ? 'armor' : 'shield'}','${String(e.name).replace(/'/g, "\\'")}')"` : ''}>${e.name}</span>
      <span class="spare-def-kind">${isArmor ? '갑옷' : '방패'}</span>
      ${can ? `<button class="weapon-btn" onclick="${isArmor ? 'wearSpareArmor' : 'equipSpareShield'}(${i})">${isArmor ? '입기' : '들기'}</button>` : ''}
      <button class="weapon-btn danger" onclick="removeSpareDefense(${i})">삭제</button>
    </div>`;
  }).join('');
}
function wearSpareArmor(i) {
  const e = state.equip[i];
  if (!e || e._type !== 'armor' || !e._data) return;
  const cur = _wornArmorEquipIdx();
  if (cur >= 0) { state.equip[cur]._equipped = false; state.equip[cur]._holdMode = null; }
  e._equipped = true; e._holdMode = 'worn';
  _wearArmor(e._data);
  if (typeof applyAttachedRunes === 'function') { try { applyAttachedRunes(); } catch (err) {} }
  recalcAll(); save();
}
function equipSpareShield(i) {
  const e = state.equip[i];
  if (!e || e._type !== 'shield' || !e._data) return;
  const cur = _wornShieldEquipIdx();
  if (cur >= 0) { state.equip[cur]._equipped = false; state.equip[cur]._holdMode = null; }
  e._equipped = true; e._holdMode = 'held';
  _equipShield(e._data);
  recalcAll(); save();
}
function removeSpareDefense(i) {
  const e = state.equip[i];
  if (!e || e._equipped || (e._type !== 'armor' && e._type !== 'shield')) return;
  removeEquip(i);
  recalcAll(); save();
}

// ── 정보 탭: 신격 ── 어떤 캐릭터든 고를 수 있다(클레릭·챔피언은 빌드 탭 칸과 같은 값).
function renderAboutDeity() {
  const el = document.getElementById('about-deity');
  if (!el || typeof _growthFieldHTML !== 'function') return;
  const d = (state.deity && typeof _getDeity === 'function') ? _getDeity(state.deity) : null;
  const key = (state.deity || '') + '|' + (d ? d.name_ko : '');
  if (el.dataset.k === key && el.innerHTML) return;
  el.dataset.k = key;
  el.innerHTML = _growthFieldHTML('<pf-icon name=sun></pf-icon>', '신격 Deity', d ? (d.name_ko || d.name_en) : '', false,
    "openDeityPicker()", state.deity ? "clearDeity()" : null);
}

function clearShield() {
  document.getElementById('shield-name').value = '';
  document.getElementById('shield-ac').value = 0;
  document.getElementById('shield-hard').value = 0;
  document.getElementById('shield-hp').value = 0;
  const hpCur = document.getElementById('shield-hp-cur');
  if (hpCur) hpCur.value = 0;
  state.shieldStowed = false;
  renderShieldCard();
  updateShieldGauge();
  save();
}

function toggleShieldStow() {
  state.shieldStowed = !state.shieldStowed;
  renderShieldCard();
  save();
}

// ── 방어 카드 액션(변경/옵션/룬/제거) ──
// "변경" = 방어구 전용 브라우저(무기 브라우저 패턴) + 지급 시 자동 착용(_equipGiveMode).
let _equipGiveMode = null;  // 'wear-armor' | 'equip-shield' | null
let armorBrowseCat = '';               // '' | light | medium | heavy | unarmored
let armorBrowseKind = 'standard';      // standard(비마법) | magic(마법 트레잇)
function openArmorBrowse() {
  equipBrowseMode = 'armor';
  armorBrowseCat = '';
  armorBrowseKind = 'standard';
  modalType = 'equip-browse';
  modalSelected = null;
  modalContext = null;
  _equipGiveMode = 'wear-armor';

  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  const searchEl = document.getElementById('modal-search');
  if (searchEl) { searchEl.value = ''; searchEl.style.display = ''; }
  document.getElementById('modal-title').textContent = '갑옷 변경';
  const fbar = document.getElementById('modal-filterbar'); if (fbar) fbar.innerHTML = '';

  let tabContainer = document.getElementById('equip-tab-container');
  if (!tabContainer) {
    tabContainer = document.createElement('div');
    tabContainer.id = 'equip-tab-container';
    // ⚠ document.querySelector('#modal-overlay .modal') 금지(다중 .modal) — #modal-body의 실제 부모(메인 모달)에 삽입.
    const modalBody = document.getElementById('modal-body');
    modalBody.parentNode.insertBefore(tabContainer, modalBody);
  }
  tabContainer.style.display = '';
  const cats = [['', '전체'], ['light', '경장'], ['medium', '중장'], ['heavy', '중량'], ['unarmored', '비무장']];
  tabContainer.innerHTML = `
    <div class="equip-tabs" id="armor-cat-tabs">
      ${cats.map(([id, ko]) => `<div class="equip-tab${id === '' ? ' active' : ''}" onclick="switchArmorCat('${id}')">${ko}</div>`).join('')}
    </div>
    <div class="equip-subtabs" id="armor-kind-tabs">
      <div class="equip-subtab active" onclick="switchArmorKind('standard')">표준</div>
      <div class="equip-subtab" onclick="switchArmorKind('magic')">마법</div>
    </div>`;

  const footer = document.querySelector('#modal-overlay .modal-footer');
  footer.innerHTML = `<div class="modal-currency" id="modal-currency">
    <div class="modal-currency-item">${coinIcon('pp',20)}<span class="coin-val" id="mc-pp">${document.getElementById('cur-pp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('gp',20)}<span class="coin-val" id="mc-gp">${document.getElementById('cur-gp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('sp',20)}<span class="coin-val" id="mc-sp">${document.getElementById('cur-sp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('cp',20)}<span class="coin-val" id="mc-cp">${document.getElementById('cur-cp')?.value||0}</span></div>
  </div>
  <button class="btn btn-cancel" onclick="closeModal()" style="width:100%;padding:12px;font-size:14px;margin-top:6px;">닫기</button>`;

  renderArmorBrowseItems();
}

function switchArmorCat(cat) {
  armorBrowseCat = cat;
  const order = ['', 'light', 'medium', 'heavy', 'unarmored'];
  const tabs = document.querySelectorAll('#armor-cat-tabs .equip-tab');
  tabs.forEach(t => t.classList.remove('active'));
  const idx = order.indexOf(cat);
  if (tabs[idx]) tabs[idx].classList.add('active');
  renderArmorBrowseItems();
}

function switchArmorKind(kind) {
  armorBrowseKind = kind;
  document.querySelectorAll('#armor-kind-tabs .equip-subtab').forEach(t => {
    t.classList.toggle('active', (t.textContent === '표준' && kind === 'standard') || (t.textContent === '마법' && kind === 'magic'));
  });
  renderArmorBrowseItems();
}

function renderArmorBrowseItems() {
  const opts = document.getElementById('modal-options');
  if (!_equipDataReady) {
    if (opts) opts.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">갑옷 데이터 불러오는 중…</div>';
    _ensureEquipData().then(ok => {
      if (ok) renderArmorBrowseItems();
      else if (opts) opts.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">갑옷 데이터를 불러오지 못했습니다.</div>';
    });
    return;
  }
  const q = (document.getElementById('modal-search')?.value || '').toLowerCase();
  // 동물 바딩(light-barding/heavy-barding)은 PC 갑옷 아님 → 제외.
  const all = PF2eEquip.legacyList({ type: 'armor', search: q }).filter(i => (i.catSlug || '') !== 'light-barding' && (i.catSlug || '') !== 'heavy-barding');
  // 표준 / 마법 = 'magical' 트레잇 기준(구체 마법갑옷·특정 매직아이템만 마법 탭으로 분리).
  const magicIds = new Set(PF2eEquip.legacyList({ type: 'armor', search: q, traits: ['magical'] }).map(i => i.id));
  let items = all.filter(i => armorBrowseKind === 'magic' ? magicIds.has(i.id) : !magicIds.has(i.id));
  if (armorBrowseCat) items = items.filter(i => (i.catSlug || '') === armorBrowseCat);
  if (opts && !items.length) { opts.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">해당 조건의 갑옷이 없습니다.</div>'; return; }
  renderOptions(items);
}
function openShieldBrowse() {
  openEquipBrowse('shield');
  _equipGiveMode = 'equip-shield';
  const t = document.getElementById('modal-title'); if (t) t.textContent = '방패 변경';
}

function _wornArmorEquipIdx() { return state.equip.findIndex(e => e._type === 'armor' && e._equipped); }
function _wornShieldEquipIdx() { return state.equip.findIndex(e => e._type === 'shield' && e._equipped); }

// ═══════════════════════════════════════════════
//  방어구 옵션 모달 (Pathbuilder식) — 강화룬/저항룬/재질/부피 오버라이드
//  정본 데이터 = GM Core(강화·탄력 룬, 정밀 재질 등급별 레벨/가격)
// ═══════════════════════════════════════════════
// ★ 강화/탄력 룬 = getRuneCatalog() 단일 소스(장비 탭 룬 목록과 동일). 상수표 하드코딩 금지.
function _armorRunes(kind) {
  const rt = kind === 'potency' ? 'potency' : 'resilient';
  const cat = (typeof getRuneCatalog === 'function') ? getRuneCatalog() : [];
  return cat.filter(r => r.attachTo === 'armor' && r.runeType === rt)
    .sort((a, b) => (a.runeValue || 0) - (b.runeValue || 0))
    .map(r => ({ v: r.runeValue, name_ko: r.name_ko, name_en: r.name_en, level: r.level, price: r.price }));
}
function _armorRuneName(kind, value) {
  if (!value) return '없음';
  const r = _armorRunes(kind).find(x => x.v === value);
  return r ? r.name_ko : '';
}
// ★ 정밀 재질 = 런타임 로드 데이터(data/armor_materials.json). 상수표 하드코딩 금지.
let _armorMatData = null, _armorMatPromise = null;
function _armorMaterials() { return (_armorMatData && _armorMatData.materials) || []; }
function _gradeKo(g) { return (_armorMatData && _armorMatData.grade_ko && _armorMatData.grade_ko[g]) || ({ low: '하급', standard: '표준급', high: '상급' })[g] || g; }
function _ensureArmorMatData() {
  if (_armorMatData) return Promise.resolve(_armorMatData);
  if (_armorMatPromise) return _armorMatPromise;
  _armorMatPromise = fetch('data/armor_materials.json?v=0.361')
    .then(r => r.ok ? r.json() : null)
    .then(j => { _armorMatData = j || { materials: [] }; return _armorMatData; })
    .catch(() => { _armorMatData = { materials: [] }; return _armorMatData; });
  return _armorMatPromise;
}
const _ARMOR_BULK_OPTS = [ [null,'없음'], [0,'— (0)'], [0.1,'L'], [1,'1'], [2,'2'], [3,'3'], [4,'4'], [5,'5'] ];

let _aoptView = 'main';   // main | potency | resilient | material
let _aoptSnap = null;     // 취소 복원용 스냅샷
let _aoptPend = null;     // 상세에 띄운 선택 항목
let _aoptPickItems = [];  // 현재 피커 목록

// 기존 「옵션」 버튼 호환 — 새 모달로 진입
function armorOptionsMenu(ev) { openArmorOptions(ev); }

function _matKo(m) { if (!m) return null; const md = _armorMaterials().find(x => x.mat === m.mat); const ko = md ? md.ko : m.mat; return `${ko} (${_gradeKo(m.grade)})`; }

// AC 분해(장비/민첩/숙련) — recalcAC와 동일 파생(대원칙0)
function _armorOptAcParts() {
  const worn = !!(document.getElementById('armor-name')?.value);
  const baseAc = parseInt(document.getElementById('armor-ac')?.value || 0);
  const item = worn ? baseAc + (state.armorPotency || 0) : 0;
  const dexCapV = document.getElementById('armor-dex')?.value;
  let dex = (typeof getMod === 'function') ? getMod('dex') : 0;
  if (worn && dexCapV && dexCapV !== '-' && dexCapV !== '') dex = Math.min(dex, parseInt(dexCapV) || 99);
  const profId = (typeof getArmorProfSelectId === 'function') ? getArmorProfSelectId() : 'prof-armor-unarmored';
  const rank = parseInt(document.getElementById(profId)?.value || 0);
  const lv = (typeof getLevel === 'function') ? getLevel() : 1;
  const prof = (typeof rankBonus === 'function') ? rankBonus(rank, lv) : 0;
  return { worn, item, dex, prof, rank, sum: item + dex + prof };
}

// 표준 획득 팝업(#modal-overlay)과 동일한 2단 body/푸터 (복원용)
const _AOPT_STD_BODY = `
  <div class="modal-list">
    <div class="modal-list-header">
      <input class="modal-search" id="modal-search" placeholder="검색..." oninput="filterOptions()">
      <div class="modal-filters" id="modal-filterbar"></div>
    </div>
    <div class="modal-list-items" id="modal-options"></div>
  </div>
  <div class="modal-detail" id="modal-detail"><div class="modal-detail-empty">항목을 선택하면 상세 정보가 표시됩니다.</div></div>`;
const _AOPT_STD_FOOTER = `<button class="btn btn-cancel" onclick="closeModal()">닫기</button><button class="btn btn-confirm" onclick="confirmModal()">선택</button>`;
function _aoptRestoreModal() {
  const body = document.getElementById('modal-body'); if (body) { body.classList.remove('detail-open'); body.innerHTML = _AOPT_STD_BODY; }
  const foot = document.querySelector('#modal-overlay .modal-footer'); if (foot) foot.innerHTML = _AOPT_STD_FOOTER;
}

function openArmorOptions(ev) {
  if (ev) ev.stopPropagation();
  _aoptSnap = {
    potency: state.armorPotency || 0,
    resilient: state.armorResilient || 0,
    material: state.armorMaterial ? { ...state.armorMaterial } : null,
    bulk: (state.armorBulkOverride != null ? state.armorBulkOverride : null),
  };
  _aoptView = 'main'; _aoptPend = null; _aoptPickItems = [];
  modalType = 'armor-opt'; modalSelected = null; modalContext = null;
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  const tc = document.getElementById('equip-tab-container'); if (tc) tc.style.display = 'none';
  _renderArmorOpt();
}

function closeArmorOptions(cancel) {
  if (cancel && _aoptSnap) {
    state.armorPotency = _aoptSnap.potency;
    state.armorResilient = _aoptSnap.resilient;
    state.armorMaterial = _aoptSnap.material;
    state.armorBulkOverride = _aoptSnap.bulk;
    if (typeof recalcAll === 'function') recalcAll();
    renderArmorCard();
  }
  _aoptSnap = null; _aoptPend = null;
  _aoptCloseModal();
}
function acceptArmorOptions() {
  if (typeof save === 'function') save();
  _aoptSnap = null; _aoptPend = null;
  _aoptCloseModal();
}
function _aoptCloseModal() {
  _aoptRestoreModal();
  const overlay = document.getElementById('modal-overlay'); if (overlay) overlay.classList.add('hidden');
  modalType = null; modalSelected = null;
}

// 룬/재질 변경 즉시 반영 (취소 시 스냅샷 복원)
function _aoptApply() { if (typeof recalcAll === 'function') recalcAll(); renderArmorCard(); }

function _renderArmorOpt() {
  if (_aoptView === 'potency' || _aoptView === 'resilient') return _renderRunePicker(_aoptView);
  if (_aoptView === 'material') return _renderMaterialPicker();

  // ── 메인(설정) 뷰 — 표준 모달 chrome 안에 설정 폼 ──
  const body = document.getElementById('modal-body');
  const foot = document.querySelector('#modal-overlay .modal-footer');
  const titleEl = document.getElementById('modal-title');
  if (!body || !foot) return;
  body.classList.remove('detail-open');
  const name = document.getElementById('armor-name')?.value || '';
  const worn = !!name;
  const displayName = worn ? name : '비무장';
  if (titleEl) titleEl.textContent = '갑옷 옵션';
  const p = _armorOptAcParts();
  const matLabel = _matKo(state.armorMaterial) || '재질 없음';
  if (!_armorMatData) _ensureArmorMatData().then(() => { if (modalType === 'armor-opt' && _aoptView === 'main') _renderArmorOpt(); }); // 재질명 라벨용 데이터 로드
  let desc = worn ? '' : '갑옷을 착용하지 않았습니다.';
  const wornEq = state.equip.find(e => e._type === 'armor' && e._equipped);
  if (worn && wornEq && wornEq._data && (wornEq._data.desc || wornEq._data._desc)) desc = wornEq._data.desc || wornEq._data._desc;

  const field = (label, val, view) => `
    <div class="aopt-row" onclick="_aoptGo('${view}')">
      <span class="aopt-label">${label}</span>
      <button class="aopt-pick">${val}</button>
    </div>`;
  const bulkOpts = _ARMOR_BULK_OPTS.map(([v, ko]) => `<option value="${v === null ? '' : v}"${state.armorBulkOverride === v ? ' selected' : ''}>${ko}</option>`).join('');

  body.innerHTML = `
    <div class="aopt-config">
      <div class="aopt-acbox">
        <div class="aopt-acname">${worn ? '갑옷' : '비무장'} AC <b>${p.sum}</b></div>
        <div class="teml-scale">${_temlScaleHtml(p.rank)}</div>
        <div class="aopt-acbreak">
          <div><span>민첩</span><b>${p.dex >= 0 ? '+' : ''}${p.dex}</b></div>
          <div><span>숙련</span><b>+${p.prof}</b></div>
          <div><span>장비</span><b>+${p.item}</b></div>
        </div>
      </div>
      <div class="aopt-fields">
        ${field('강화 룬', _armorRuneName('potency', state.armorPotency || 0), 'potency')}
        ${field('저항 룬', _armorRuneName('resilient', state.armorResilient || 0), 'resilient')}
        ${field('재질', matLabel, 'material')}
        <div class="aopt-row">
          <span class="aopt-label">부피 오버라이드</span>
          ${_chipSel(`<select class="aopt-select" onchange="_aoptSetBulk(this.value)">${bulkOpts}</select>`)}
        </div>
      </div>
      ${desc ? `<div class="aopt-desc">${desc}</div>` : ''}
    </div>`;
  foot.innerHTML = `
    <button class="btn btn-cancel" onclick="closeArmorOptions(true)">취소</button>
    <button class="btn btn-confirm" onclick="acceptArmorOptions()">확인</button>`;
}

function _aoptGo(view) { _aoptPend = null; modalSelected = null; _aoptView = view; _renderArmorOpt(); }
function _aoptBack() { _aoptGo('main'); }

function _aoptSetBulk(v) {
  state.armorBulkOverride = (v === '' ? null : parseFloat(v));
  if (typeof recalcBulk === 'function') recalcBulk();
  renderArmorCard();
}

// ── 룬/재질 피커 = 표준 획득 팝업(목록 modal-options + 상세 modal-detail + 통화 푸터, 획득/구매) ──
function _aoptPickerChrome(titleTxt) {
  const titleEl = document.getElementById('modal-title'); if (titleEl) titleEl.textContent = titleTxt;
  _aoptRestoreModal();  // 표준 2단 body 확보 (#modal-options / #modal-detail 재생성)
  const sh = document.querySelector('#modal-overlay .modal-list-header'); if (sh) sh.style.display = 'none'; // 짧은 목록 → 검색 숨김
  const foot = document.querySelector('#modal-overlay .modal-footer');
  foot.innerHTML = `<div class="modal-currency" id="modal-currency">
    <div class="modal-currency-item">${coinIcon('pp',20)}<span class="coin-val" id="mc-pp">${document.getElementById('cur-pp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('gp',20)}<span class="coin-val" id="mc-gp">${document.getElementById('cur-gp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('sp',20)}<span class="coin-val" id="mc-sp">${document.getElementById('cur-sp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('cp',20)}<span class="coin-val" id="mc-cp">${document.getElementById('cur-cp')?.value||0}</span></div>
  </div>
  <button class="btn btn-cancel" onclick="_aoptBack()" style="width:100%;padding:12px;font-size:14px;margin-top:6px;">← 갑옷 옵션으로</button>`;
}
function _aoptRow(item, sel) {
  return `<div class="opt-row${sel ? ' selected' : ''}" data-pk="${item._pk}" onclick="_aoptSelectPick('${item._pk}')">
    <div class="opt-row-icon"><pf-icon name=scroll></pf-icon></div>
    <span class="opt-row-name">${item.name_ko}</span>
    <span class="opt-row-level r${Math.min(item.level,10)}">Lv ${item.level}</span>
    <span class="opt-row-price">${typeof priceWithIcons==='function'?priceWithIcons(item.price,14):item.price}</span>
  </div>`;
}
function _renderRunePicker(kind) {
  const cur = kind === 'potency' ? (state.armorPotency||0) : (state.armorResilient||0);
  _aoptPickerChrome(kind === 'potency' ? '강화 룬 (Potency)' : '탄력 룬 (Resilient)');
  const opts = document.getElementById('modal-options');
  const runes = _armorRunes(kind);   // getRuneCatalog 단일 소스
  if (!runes.length) {  // 장비 카탈로그 미로드 → 로드 후 재렌더
    if (opts) opts.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">룬 데이터 불러오는 중…</div>';
    if (typeof _ensureEquipData === 'function') _ensureEquipData().then(ok => { if (ok && modalType === 'armor-opt' && _aoptView === kind) _renderRunePicker(kind); });
    return;
  }
  _aoptPickItems = runes.map(r => ({ _pk: kind+':'+r.v, _kind: kind, v: r.v, name_ko: r.name_ko, name_en: r.name_en, level: r.level, price: r.price }));
  if (opts) opts.innerHTML = _aoptPickItems.map(it => _aoptRow(it, cur === it.v)).join('');
  const cd = _aoptPickItems.find(it => it.v === cur);
  if (cd && window.innerWidth > 900) _aoptSelectPick(cd._pk); else _aoptPickEmptyDetail(kind);
}
function _renderMaterialPicker() {
  const cur = state.armorMaterial;
  _aoptPickerChrome('정밀 재질 (Material)');
  const opts = document.getElementById('modal-options');
  const mats = _armorMaterials();   // data/armor_materials.json 단일 소스
  if (!mats.length) {  // 미로드 → 로드 후 재렌더
    if (opts) opts.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">재질 데이터 불러오는 중…</div>';
    _ensureArmorMatData().then(() => { if (modalType === 'armor-opt' && _aoptView === 'material') _renderMaterialPicker(); });
    return;
  }
  _aoptPickItems = [];
  mats.forEach(md => (md.grades||[]).forEach(g => _aoptPickItems.push({ _pk: 'mat:'+md.mat+':'+g.g, _kind:'material', mat: md.mat, grade: g.g, name_ko: md.ko+' ('+_gradeKo(g.g)+')', name_en: md.mat+' '+g.g, level: g.level, price: g.price })));
  if (opts) opts.innerHTML = _aoptPickItems.map(it => _aoptRow(it, cur && cur.mat===it.mat && cur.grade===it.grade)).join('');
  const cd = _aoptPickItems.find(it => cur && it.mat===cur.mat && it.grade===cur.grade);
  if (cd && window.innerWidth > 900) _aoptSelectPick(cd._pk); else _aoptPickEmptyDetail('material');
}
function _aoptPickEmptyDetail(kind) {
  const d = document.getElementById('modal-detail'); if (!d) return;
  const rm = kind==='material' ? '재질' : '룬';
  d.innerHTML = `<div class="modal-detail-empty">항목을 선택하면 상세가 표시됩니다.<br>현재 부착된 ${rm}이 없습니다.</div>`;
}
function _aoptSelectPick(pk) {
  const item = _aoptPickItems.find(i => i._pk === pk); if (!item) return;
  _aoptPend = item;
  const opts = document.getElementById('modal-options');
  if (opts) { opts.querySelectorAll('.opt-row').forEach(r => r.classList.toggle('selected', r.getAttribute('data-pk') === pk)); }
  const d = document.getElementById('modal-detail'); if (!d) return;
  const isCur = (item._kind==='material')
    ? (state.armorMaterial && state.armorMaterial.mat===item.mat && state.armorMaterial.grade===item.grade)
    : ((item._kind==='potency'?(state.armorPotency||0):(state.armorResilient||0)) === item.v);
  d.innerHTML = `
    <div class="modal-detail-back" onclick="document.getElementById('modal-body').classList.remove('detail-open')">← 목록으로</div>
    <div class="modal-detail-title">${item.name_ko}</div>
    <div class="modal-detail-en">${item.name_en}</div>
    <div style="margin:12px 0;font-size:13px;line-height:2.2;">
      <div><strong>레벨:</strong> ${item.level}</div>
      <div><strong>가격:</strong> ${item.price}</div>
    </div>
    <div class="equip-give-buy">
      <button class="btn-give" onclick="_aoptApplyPick(false)">획득</button>
      <button class="btn-buy" onclick="_aoptApplyPick(true)">구매</button>
      ${isCur ? `<button class="btn-give" style="background:var(--bg4);color:var(--text2);" onclick="_aoptRemovePick()">제거</button>` : ''}
    </div>`;
  const mb = document.getElementById('modal-body'); if (mb && window.innerWidth <= 900) mb.classList.add('detail-open');
}
function _aoptApplyPick(buy) {
  const item = _aoptPend; if (!item) return;
  if (buy) { const cp = (typeof parsePrice==='function')?parsePrice(item.price):0; if (cp && typeof getCurrencyTotalCp==='function' && getCurrencyTotalCp() < cp) { alert('소지금이 부족합니다! 필요: '+item.price); return; } if (cp && typeof deductCurrency==='function') deductCurrency(cp); }
  if (item._kind === 'material') state.armorMaterial = { mat: item.mat, grade: item.grade };
  else if (item._kind === 'potency') state.armorPotency = item.v;
  else state.armorResilient = item.v;
  _aoptApply();
  _aoptGo('main');
}
function _aoptRemovePick() {
  const item = _aoptPend; if (!item) return;
  if (item._kind === 'material') state.armorMaterial = null;
  else if (item._kind === 'potency') state.armorPotency = 0;
  else state.armorResilient = 0;
  _aoptApply();
  _aoptGo('main');
}

function _removeWornArmor() {
  const idx = _wornArmorEquipIdx();
  if (idx >= 0) removeEquip(idx);
  if (typeof _unwearArmor === 'function') _unwearArmor();
  if (typeof recalcAll === 'function') recalcAll();
  save();
}

function removeShield() {
  const idx = _wornShieldEquipIdx();
  if (idx >= 0) removeEquip(idx);
  if (typeof _unequipShield === 'function') _unequipShield();
  if (typeof recalcAll === 'function') recalcAll();
  save();
}

// 갑옷/방패 룬 관리 팝업 (무기 룬 팝업과 동일 패턴, 착용 중인 장비 대상)
function _defenseRunesPopup(kind, ev) {
  if (ev) ev.stopPropagation();
  const eqIdx = kind === 'armor' ? _wornArmorEquipIdx() : _wornShieldEquipIdx();
  const label = kind === 'armor' ? '갑옷' : '방패';
  if (eqIdx < 0) {
    _openWeaponPopup(ev, `<div class="wpop-title">룬</div><div class="wpop-note">착용한 ${label}이 없거나 인벤토리와 연결되어 있지 않아 룬을 부착할 수 없습니다.</div>`);
    return;
  }
  const attached = (typeof _getAttachedRunes === 'function') ? _getAttachedRunes(eqIdx) : [];
  const attHtml = attached.length ? attached.map(r => {
    const ri = state.equip.indexOf(r);
    return `<div class="wpop-rune"><span>${r.name}</span><button onclick="detachRune(${ri});_closeWeaponPopup()">해제</button></div>`;
  }).join('') : '<div class="wpop-note">부착된 룬이 없습니다.</div>';
  const avail = state.equip.map((e, idx) => ({ e, idx })).filter(x => x.e._isRune && x.e._runeData?.attachTo === kind && (x.e._attachedTo === null || x.e._attachedTo === undefined));
  const availHtml = avail.length ? avail.map(x => `<div class="wpop-rune"><span>${x.e.name}</span><button onclick="attachRune(${x.idx},${eqIdx});_closeWeaponPopup()">부착</button></div>`).join('') : `<div class="wpop-note">보유한 ${label} 룬이 없습니다. 장비 탭에서 룬을 구매·획득하세요.</div>`;
  _openWeaponPopup(ev, `<div class="wpop-title">${label} 룬 관리</div><div class="wpop-sec">부착됨</div>${attHtml}<div class="wpop-sec">보유 룬</div>${availHtml}`);
}
function armorRunesPopup(ev) { _defenseRunesPopup('armor', ev); }
function shieldRunesPopup(ev) { _defenseRunesPopup('shield', ev); }

// ── Weapon category mapping ──
function getWeaponCategory(w) {
  // 정본 = FVTT 원본 slug(catSlug: simple/martial/advanced/unarmed). 번역 드리프트 무관.
  const slug = (w._dbData?.catSlug || w.catSlug || '').toLowerCase();
  if (slug === 'unarmed') return 'unarmed';
  if (slug === 'advanced') return 'advanced';
  if (slug === 'martial') return 'martial';
  if (slug === 'simple') return 'simple';
  // 폴백: 구 저장/레거시 한글·영문 표기
  const cat = (w._dbData?.category || w.category || '').toLowerCase();
  if (cat.includes('비무장') || cat.includes('unarmed')) return 'unarmed';
  if (cat.includes('고급') || cat.includes('advanced') || cat.includes('상급')) return 'advanced';
  if (cat.includes('군용') || cat.includes('martial')) return 'martial';
  if (cat.includes('단순') || cat.includes('simple')) return 'simple';
  // Fallback: check traits
  const traits = getWeaponTraits(w);
  if (traits.some(t=>t.includes('비무장'))) return 'unarmed';
  return 'simple';
}

function getWeaponTraits(w) {
  if (w._dbData?.traits) return w._dbData.traits;
  if (Array.isArray(w.traits)) return w.traits;
  if (typeof w.traits === 'string') return w.traits.split(',').map(t=>t.trim()).filter(Boolean);
  return [];
}

function isRangedWeapon(w) {
  const cat = (w._dbData?.category || w.category || '').toLowerCase();
  if (cat.includes('원거리') || cat.includes('ranged')) return true;
  const range = w._dbData?.range || w.range;
  if (range && range > 0) return true;
  return false;
}

function hasWeaponTrait(w, traitKey) {
  const traits = getWeaponTraits(w);
  return traits.some(t => t.toLowerCase().includes(traitKey.toLowerCase()));
}

// ── Hit & Damage Calculation ──
function calcWeaponHit(w) {
  // 계산 코어: 장비와 이어진 무기는 코어의 타격 수치(능력치·숙련·룬·재주·상태 이상 반영)
  const _st = (typeof PFBridge !== 'undefined') ? PFBridge.strikeFor(w) : null;
  if (_st) return _st.mod;
  let cat = getWeaponCategory(w);
  const wpName = w.name || w._dbData?.name_ko || '';
  // 무기 친숙: 해당 무기를 한 카테고리 낮춰 취급 (군용→단순, 고급→군용)
  if (state._fb?.familiarWeapons?.includes(wpName)) {
    if (cat === 'martial') cat = 'simple';
    else if (cat === 'advanced') cat = 'martial';
  }
  const profSelId = 'prof-weapon-' + cat;
  let rank = parseInt(document.getElementById(profSelId)?.value || 0);
  // 개별 무기 훈련됨: 해당 무기에 최소 훈련됨(2) 보장
  if (state._fb?.trainedWeapons?.includes(wpName) && rank < 2) {
    rank = 2;
  }
  const lv = getLevel();
  // 무술 경험: 11레벨 이상이면 모든 무기 숙련, 미만이면 미숙련이어도 레벨을 숙련 보너스로
  if (state._fb?.martialExperience && rank < 2) {
    rank = lv >= 11 ? 2 : 0;
  }
  const profBonus = rankBonus(rank, lv) || (state._fb?.martialExperience ? lv : 0);

  // Ability modifier
  let abilMod;
  const ranged = isRangedWeapon(w);
  const finesse = hasWeaponTrait(w, '기교') || hasWeaponTrait(w, 'finesse');
  if (ranged) {
    abilMod = getMod('dex');
  } else if (finesse) {
    abilMod = Math.max(getMod('str'), getMod('dex'));
  } else {
    abilMod = getMod('str');
  }

  // Item bonus (potency rune)
  const itemBonus = parseInt(w._potency) || 0;
  // 파손 페널티: -2
  const brokenPen = w._broken ? -2 : 0;

  return abilMod + profBonus + itemBonus + brokenPen;
}

function calcWeaponDamage(w) {
  const _st = (typeof PFBridge !== 'undefined') ? PFBridge.strikeFor(w) : null;
  if (_st) {
    // 계산 코어: 주사위 + 늘 붙는 수정치. 피해 종류는 한글로. 속성 룬의 추가 피해는 무기 카드가 들고 있는 값을 덧붙인다.
    const dk = (t) => (typeof PF2eEquip !== 'undefined' && PF2eEquip.damageTypeKo) ? PF2eEquip.damageTypeKo(t) : t;
    const D = _st.damage; let dice = D.dice, c = 0; const xd = [];
    const _catKo = c => ({ precision: ' 정밀', splash: ' 튐', persistent: ' 지속' }[c] || '');
    (D.extraDice || []).forEach(d => { if (d.critical === true) return; if (!d.category && !d.type && d.die === D.die) dice += d.n; else if (!d.type || d.type === D.type) { if (!d.category && d.die === D.die) dice += d.n; else xd.push(d.n + d.die + _catKo(d.category)); } else xd.push(d.n + d.die + _catKo(d.category) + ' ' + dk(d.type)); });
    const others = [];
    (D.mods || []).forEach(m => { if (!m.enabled || !m.value || m.critical === true) return; if (m.damageType && m.damageType !== D.type) { others.push((m.value > 0 ? '+' : '') + m.value + ' ' + dk(m.damageType)); return; } if (m.damageCategory) { others.push((m.value > 0 ? '+' : '') + m.value + ' ' + ({ splash: '튐', persistent: '지속', precision: '정밀' }[m.damageCategory] || m.damageCategory)); return; } c += m.value; });
    let str = dice ? dice + D.die : '';
    if (c > 0) str += '+' + c; else if (c < 0) str += c;
    if (!str) str = '0';
    if (D.type) str += ' ' + dk(D.type);
    xd.forEach(x => { str += ' + ' + x; }); others.forEach(x => { str += ' ' + x; });
    (w._runeDamage || []).filter(d => !d.persistent).forEach(d => { str += ' + ' + d.dice + ' ' + dk(d.type); });
    const am = (D.mods || []).find(m => m.type === 'ability' && m.enabled);
    return { str, abilMod: am ? am.value : 0 };
  }
  // Parse base damage dice from DB or stored string
  const rawDmg = w._dbData?.damage || w.dmg || '';
  const diceMatch = rawDmg.match(/(\d+)?d(\d+)/);
  let numDice = diceMatch ? parseInt(diceMatch[1] || 1) : 0;
  let dieSizeBase = diceMatch ? parseInt(diceMatch[2]) : 0;
  const dmgTypeMatch = rawDmg.match(/\s+([A-Z]|[가-힣]+)\s*$/);
  let dmgType = dmgTypeMatch ? dmgTypeMatch[1] : '';
  // Map single-letter damage types
  const typeMap = {'B':'타격','P':'관통','S':'참격','b':'타격','p':'관통','s':'참격'};
  if (typeMap[dmgType]) dmgType = typeMap[dmgType];

  // 치명적 단순함(Deadly Simplicity): 신격 선호 무기가 단순/비무장 & d6이하 → 주사위 +1단계
  if (state._deityWeapon && (w._dbData?.id || '') === state._deityWeapon) {
    const wpCat = getWeaponCategory(w);
    if ((wpCat === 'simple' || wpCat === 'unarmed') && dieSizeBase > 0 && dieSizeBase <= 6) {
      const stepUp = {4:6, 6:8};
      if (stepUp[dieSizeBase]) dieSizeBase = stepUp[dieSizeBase];
    }
  }

  // Two-hand: check if toggled and weapon has 양손 trait
  let dieSize = dieSizeBase;
  if (w._twoHand) {
    const traits = getWeaponTraits(w);
    const thTrait = traits.find(t => t.includes('양손') || t.toLowerCase().includes('two-hand'));
    if (thTrait) {
      const thMatch = thTrait.match(/d(\d+)/);
      if (thMatch) dieSize = parseInt(thMatch[1]);
    }
  }

  // Striking rune: adds extra dice
  const striking = parseInt(w._striking) || 0;
  numDice += striking;

  // Ability modifier for damage
  let abilMod = 0;
  const ranged = isRangedWeapon(w);
  const propulsive = hasWeaponTrait(w, '추진') || hasWeaponTrait(w, 'propulsive');
  if (!ranged) {
    abilMod = getMod('str');
  } else if (propulsive) {
    abilMod = Math.floor(getMod('str') / 2);
    if (getMod('str') < 0) abilMod = getMod('str'); // negative STR fully applied
  }

  // Rune damage bonus (potency doesn't add to damage in PF2e, only hit; striking adds dice above)
  // 속성 룬 추가 피해: 비지속(명중 시)은 피해식에 "+1d6 화염"으로, 지속/치명은 노트(w._runeNotes)로.
  // 피해유형 한글 = 정본 글로서리 리졸버 단일 사용(로컬 맵 divergence 제거 — void 공허/spirit 영혼/vitality 활력).
  const _dtKo = (t) => (typeof PF2eEquip !== 'undefined' && PF2eEquip.damageTypeKo) ? PF2eEquip.damageTypeKo(t) : t;
  let runeDmgStr = '';
  (w._runeDamage || []).filter(d => !d.persistent).forEach(d => { runeDmgStr += ' + ' + d.dice + ' ' + _dtKo(d.type); });

  const totalBonus = abilMod;
  if (numDice === 0 && dieSizeBase === 0) {
    // No parseable dice, return raw string
    return { str: (rawDmg || '—') + runeDmgStr, abilMod };
  }
  let str = numDice + 'd' + dieSize;
  if (totalBonus > 0) str += '+' + totalBonus;
  else if (totalBonus < 0) str += totalBonus;
  if (dmgType) str += ' ' + dmgType;
  str += runeDmgStr;
  return { str, abilMod };
}

// ── Popup helpers ──
let activeRunePopup = null;
function closeRunePopup() {
  const p = document.getElementById('rune-popup-active');
  if (p) p.remove();
  activeRunePopup = null;
}
function closeRunePopupOutside(e) {
  if (activeRunePopup && !activeRunePopup.contains(e.target)) {
    closeRunePopup();
  }
}

// ── Stow toggle ──
function toggleWeaponStow(idx) {
  const w = state.weapons[idx];
  if (!w) return;
  w._stowed = !w._stowed;
  if (w._stowed) { w._dropped = false; w._twoHand = false; }
  renderWeapons();
  save();
}

// ═══════════════════════════════════════════════
//  WEAPON ACTIONS (들기/넣기/떨구기/줍기/그립)
// ═══════════════════════════════════════════════

function _hasTwoHandTrait(w) {
  const traits = getWeaponTraits(w);
  return traits.some(t => t.includes('양손') || t.toLowerCase().includes('two-hand'));
}

// 무기탭 → 장비탭 동기화 헬퍼
function _syncEquipHoldMode(w, mode) {
  if (w._fromEquip !== undefined) {
    const eq = state.equip[w._fromEquip];
    if (eq) {
      eq._holdMode = mode;
      eq._equipped = mode === 'one' || mode === 'two' || mode === 'worn';
    }
  }
}

function drawWeapon(idx) {
  const w = state.weapons[idx];
  if (!w) return;
  w._stowed = false;
  w._dropped = false;
  if ((w._dbData?.hands) === 2) w._twoHand = true;
  _syncEquipHoldMode(w, w._twoHand ? 'two' : 'one');
  renderWeapons(); renderEquip(); save();
}

function stowWeapon(idx) {
  const w = state.weapons[idx];
  if (!w) return;
  w._stowed = true;
  w._dropped = false;
  w._twoHand = false;
  _syncEquipHoldMode(w, 'stowed');
  renderWeapons(); renderEquip(); save();
}

function dropWeapon(idx) {
  const w = state.weapons[idx];
  if (!w) return;
  w._stowed = false;
  w._dropped = true;
  w._twoHand = false;
  _syncEquipHoldMode(w, 'dropped');
  renderWeapons(); renderEquip(); save();
}

function pickUpWeapon(idx) {
  drawWeapon(idx);
}

function toggleGrip(idx) {
  const w = state.weapons[idx];
  if (!w) return;
  w._twoHand = !w._twoHand;
  _syncEquipHoldMode(w, w._twoHand ? 'two' : 'one');
  renderWeapons(); renderEquip(); save();
}

// state.equip의 무기/방패를 무기 탭 카드(state.weapons)로 자동 동기화.
//   무기 추가는 장비 탭이 아니라 무기 탭에 나타난다(사용자 요청). 장비 탭 렌더는 무기/방패 범주를 제외.
//   기존 저장본(무기가 equip에만 있던 것)도 로드 시 이 동기화로 무기 탭에 표시됨. state.weapons에 직접 push(재귀 없음).
function _ensureWeaponCards() {
  // 방패는 방어 탭(방패 카드)에서 관리 → 무기 탭의 방패 카드는 제거.
  for (let k = state.weapons.length - 1; k >= 0; k--) { if (state.weapons[k] && state.weapons[k]._isShield) state.weapons.splice(k, 1); }
  let added = false;
  for (let i = 0; i < state.equip.length; i++) {
    const e = state.equip[i];
    if (!e || e._isRune) continue;
    if (e._type !== 'weapon') continue;   // 방패 제외(방어 탭 관리)
    if (state.weapons.some(w => w._fromEquip === i)) continue;
    const d = e._data || {};
    const isShield = false;
    state.weapons.push({
      id: 'w-' + Date.now() + '-' + i,
      name: d.name_ko || e.name || (isShield ? '방패' : '무기'),
      dmg: isShield ? '' : (d.damage || ''),
      traits: isShield ? '' : (d.traits || []).join(', '),
      _dbData: isShield ? null : d,
      _isShield: isShield,
      category: isShield ? 'shield' : d.category,
      range: d.range,
      _fromEquip: i,
      _broken: e._broken || false,
      _twoHand: (d.hands === 2),
      _stowed: e._holdMode === 'stowed',
      _dropped: e._holdMode === 'dropped',
      _potency: 0, _striking: 0, _runeDamage: [], _runeNotes: [], _propertyRunes: [],
    });
    added = true;
  }
  if (added && typeof applyAttachedRunes === 'function') {
    state.equip.forEach((e, i) => { if ((e._type === 'weapon' || e._type === 'shield') && !e._isRune) applyAttachedRunes(i); });
  }
  return added;
}

// TEML 등급 스케일 HTML(T/E/M/L 4원, 현재 rank만 강조). rank = 0/2/4/6/8.
function _temlScaleHtml(rank) {
  const ranks = [['T', 2], ['E', 4], ['M', 6], ['L', 8]];
  return ranks.map(([c, rv]) => `<span class="teml-c${rank === rv ? ' on' : ''}">${c}</span>`).join('');
}
// 무기 탭 상단 4범주 숙련 스케일 갱신 (syncAllProfRanks에서 호출)
function updateWeaponTeml() {
  ['simple', 'martial', 'advanced', 'unarmed'].forEach(c => {
    const el = document.getElementById('teml-weapon-' + c);
    if (el) el.innerHTML = _temlScaleHtml(parseInt(document.getElementById('prof-weapon-' + c)?.value || 0));
  });
}
// 방어 탭 상단 갑옷 4범주 숙련 스케일 갱신
function updateArmorTeml() {
  ['light', 'medium', 'heavy', 'unarmored'].forEach(c => {
    const el = document.getElementById('teml-armor-' + c);
    if (el) el.innerHTML = _temlScaleHtml(parseInt(document.getElementById('prof-armor-' + c)?.value || 0));
  });
}

function renderWeapons() {
  _ensureWeaponCards();   // equip의 무기/방패 → 무기 탭 카드 동기화(신규 추가·기존 저장본)
  const list = document.getElementById('weapons-list');
  if (!list) return;
  list.innerHTML = '';
  state.weapons.forEach((w,i) => {
    const card = document.createElement('div');
    const isDropped = w._dropped || false;
    card.className = 'weapon-card' + (w._stowed ? ' stowed' : '') + (isDropped ? ' dropped' : '');

    const escapedName = (w.name||'').replace(/'/g,"\\'").replace(/"/g,'&quot;');
    const traits = getWeaponTraits(w);
    const traitHtml = traits.map(t=>traitTag(t)).join(' ');

    // Calculate hit and damage
    const hitMod = calcWeaponHit(w);
    const dmgResult = calcWeaponDamage(w);
    const hitStr = fmtBonus(hitMod);
    const dmgStr = dmgResult.str || '—';

    // Range info
    const range = w._dbData?.range || w.range || null;
    const rangeHtml = range ? `<div class="weapon-card-range">사거리 ${range} ft.</div>` : '';

    // Rune indicator text
    let runeInfo = '';
    const _propRuneNames = (w._runeNotes || []).map(n => String(n).split(':')[0].trim());
    if ((w._potency||0) > 0 || (w._striking||0) > 0 || _propRuneNames.length) {
      const parts = [];
      if (w._potency > 0) parts.push('+'+w._potency+' 잠재력');
      if (w._striking === 1) parts.push('강타');
      if (w._striking === 2) parts.push('상위 강타');
      if (w._striking === 3) parts.push('최상위 강타');
      _propRuneNames.forEach(n => parts.push(n));
      const _tip = (w._runeNotes || []).length ? ` title="${(w._runeNotes||[]).join('&#10;').replace(/"/g,'&quot;')}"` : '';
      runeInfo = `<span style="font-size:9px;color:var(--accent);margin-left:6px;cursor:help;"${_tip}>[${parts.join(', ')}]</span>`;
    }

    // 개별 무기 숙련도 표시 (TEML 뱃지) — 무기 친숙/훈련 반영
    let wpCat = getWeaponCategory(w);
    const wpNameForFam = w.name || w._dbData?.name_ko || '';
    if (state._fb?.familiarWeapons?.includes(wpNameForFam)) {
      if (wpCat === 'martial') wpCat = 'simple';
      else if (wpCat === 'advanced') wpCat = 'martial';
    }
    let wpProfVal = parseInt(document.getElementById('prof-weapon-'+wpCat)?.value||0);
    if (state._fb?.trainedWeapons?.includes(wpNameForFam) && wpProfVal < 2) wpProfVal = 2;
    if (state._fb?.martialExperience && wpProfVal < 2 && getLevel() >= 11) wpProfVal = 2;
    { const _cs = (typeof PFBridge !== 'undefined') ? PFBridge.strikeFor(w) : null; if (_cs && _cs.rank != null) wpProfVal = _cs.rank * 2; }   // 이 무기의 실제 등급(무기 군 숙련 등 반영)
    const wpTemlMap = {0:['U','미숙련',''],2:['T','숙련','trained'],4:['E','전문가','expert'],6:['M','달인','master'],8:['L','전설','legendary']};
    const [wpTemlLetter, wpProfName, wpProfCls] = wpTemlMap[wpProfVal]||['U','미숙련',''];
    const wpCatLabel = {simple:'단순',martial:'군용',advanced:'고급',unarmed:'비무장'}[wpCat]||wpCat;

    // 순서 이동 가능 여부
    const isFirst = i === 0, isLast = i === state.weapons.length - 1;
    // 수납/꺼내기 토글
    const stowBtn = w._stowed
      ? `<button class="weapon-btn" onclick="drawWeapon(${i})" title="꺼내기 (행동 1)">꺼내기</button>`
      : `<button class="weapon-btn" onclick="stowWeapon(${i})" title="수납 (행동 1)">수납</button>`;

    // Pathbuilder의 무기 카드 순서: 이름 → 특성 → 명중(+숙련 등급·능력치·숙련·장비) → 피해 → 아래쪽 버튼 줄
    const _st = (typeof PFBridge !== 'undefined') ? PFBridge.strikeFor(w) : null;
    const _bd = (_st && typeof _statBreakHtml === 'function') ? `<span class="stat-break">${_statBreakHtml(_st)}</span>` : '';
    card.innerHTML = `
      <div class="weapon-card-body">
        <div class="weapon-card-name" onclick="showInfo('weapon','${escapedName}')">
          ${iconImg('equipment', w) || '<pf-icon name=sword></pf-icon> '}${w._broken?'<span style="color:var(--red-light);">파손된 </span>':''}${w.name||'무기'}${runeInfo}${isDropped ? '<span class="wc-flag" style="color:var(--red-light,#c66);">[바닥]</span>' : ''}${w._twoHand ? '<span class="wc-flag" style="color:var(--accent);">[양손]</span>' : ''}
        </div>
        ${traitHtml ? `<div class="weapon-card-traits">${traitHtml}</div>` : ''}
        ${wpProfVal > 0 ? (_bd ? '' : `<div class="weapon-prof-line"><span class="prof-rank-badge ${wpProfCls}">${wpTemlLetter}</span> ${wpCatLabel} 무기 ${wpProfName}</div>`) : `<div class="weapon-prof-line warn"><pf-icon name=alert></pf-icon> ${wpCatLabel} 무기 미숙련</div>`}
        <div class="weapon-stat-row weapon-atk-row">
          <div class="weapon-stat"${_st ? ` onclick="event.stopPropagation();openProfInfo('strike', ${i})" style="cursor:pointer;" title="명중·피해 계산 내역"` : ' title="명중 굴림"'}>
            <span class="stat-label">명중</span>
            <span class="stat-val" style="${w._broken?'color:var(--red-light);':''}">${hitStr}</span>
          </div>
          ${_bd}
        </div>
        <div class="weapon-stat-row">
          <div class="weapon-stat weapon-stat-dmg" data-dmg="${(dmgResult.str||'').replace(/"/g,'&quot;')}" title="피해 굴림">
            <span class="stat-label">피해</span>
            <span class="stat-val dmg">${dmgStr}</span>
          </div>
        </div>
        ${rangeHtml}
      </div>
      <div class="weapon-card-header weapon-card-foot">
        <button class="weapon-btn wb-roll" onclick="rollWeapon(${i})" title="명중 굴림"><pf-icon name=die></pf-icon> 굴림</button>
        <button class="weapon-btn" onclick="weaponOptionsMenu(${i},event)" title="옵션">옵션</button>
        <button class="weapon-btn" onclick="weaponRunesPopup(${i},event)" title="룬">룬</button>
        <button class="weapon-btn" onclick="showInfo('weapon','${escapedName}')" title="정보">정보</button>
        ${stowBtn}
        <button class="weapon-btn danger" onclick="removeWeapon(${i})" title="삭제">×</button>
        <span style="flex:1;"></span>
        <button class="weapon-reorder" onclick="moveWeapon(${i},-1)" title="위로 이동" ${isFirst?'disabled':''}>▲</button>
        <button class="weapon-reorder" onclick="moveWeapon(${i},1)" title="아래로 이동" ${isLast?'disabled':''}>▼</button>
      </div>
    `;
    list.appendChild(card);
  });
  _renderNaturalStrikes(list);
}

// ── 소지품이 아닌 공격: 주먹, 그리고 혈통·유산·재주가 준 발톱·턱·부리 등 (계산 코어의 타격 목록) ──
//   종이 시트의 근접 공격 칸에 적는 것. 무기 카드와 같은 틀로 그리되 꺼내기·룬·삭제는 없다.
function _naturalStrikeObj(slug) { return { _coreStrike: slug }; }
function _renderNaturalStrikes(list) {
  const arr = (typeof PFBridge !== 'undefined' && PFBridge.naturalStrikes) ? PFBridge.naturalStrikes() : [];
  if (!arr.length) return;
  const S = PFBridge.current();
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const TEML = { 0: ['U', '미숙련', ''], 1: ['T', '숙련', 'trained'], 2: ['E', '전문가', 'expert'], 3: ['M', '달인', 'master'], 4: ['L', '전설', 'legendary'] };
  const head = document.createElement('div'); head.className = 'weapon-nat-h'; head.textContent = '비무장·타고난 공격';
  list.appendChild(head);
  arr.forEach(st => {
    const w = _naturalStrikeObj(st.slug);
    const dmg = calcWeaponDamage(w).str || '—';
    const [tl, tn, tc] = TEML[st.rank || 0] || TEML[0];
    const src = st.fromRule ? (S.items.find(i => i.slug === st.fromRule) || {}).name : '';
    const traitHtml = (st.traits || []).map(t => traitTag(t)).join(' ');
    const card = document.createElement('div'); card.className = 'weapon-card weapon-nat'; card.dataset.strike = st.slug;
    card.innerHTML = `
      <div class="weapon-card-body">
        <div class="weapon-card-name">${esc(st.name)}${src && String(src).split(' (')[0] !== st.name ? `<span class="wc-flag">${esc(String(src).split(' (')[0])}</span>` : ''}</div>
        ${traitHtml ? `<div class="weapon-card-traits">${traitHtml}</div>` : ''}
        ${st.rank > 0 ? '' : '<div class="weapon-prof-line warn"><pf-icon name=alert></pf-icon> 비무장 공격 미숙련</div>'}
        <div class="weapon-stat-row weapon-atk-row">
          <div class="weapon-stat" onclick="event.stopPropagation();openProfInfo('strike', 'core:${esc(st.slug)}')" style="cursor:pointer;" title="명중·피해 계산 내역">
            <span class="stat-label">명중</span>
            <span class="stat-val">${fmtBonus(st.mod)}</span>
          </div>
          <span class="stat-break">${_statBreakHtml(st)}</span>
        </div>
        <div class="weapon-stat-row">
          <div class="weapon-stat weapon-stat-dmg" data-dmg="${esc(dmg)}" title="피해 굴림">
            <span class="stat-label">피해</span>
            <span class="stat-val dmg">${esc(dmg)}</span>
          </div>
        </div>
      </div>`;
    list.appendChild(card);
  });
}

function removeWeapon(i) {
  const w = state.weapons[i];
  const eqIdx = (w && w._fromEquip != null) ? w._fromEquip : null;
  state.weapons.splice(i, 1);
  // 무기 탭 카드는 equip의 무기 항목과 1:1 → 연결된 equip 항목도 제거(안 하면 동기화가 카드를 재생성).
  if (eqIdx != null && state.equip[eqIdx]) {
    removeEquip(eqIdx);   // equip 제거 + _fromEquip/룬 인덱스 재정렬 + renderEquip + save
  }
  renderWeapons();
  save();
}

// ── 무기 카드 액션(굴림/순서/옵션/룬/파손/인쇄) ──
function rollWeapon(i) {
  const w = state.weapons[i]; if (!w) return;
  const hitMod = calcWeaponHit(w);
  const name = w.name || '무기';
  if (typeof DiceRoller !== 'undefined' && DiceRoller.rollCheck) DiceRoller.rollCheck(hitMod, name + ' 명중');
}

function moveWeapon(i, dir) {
  const j = i + dir;
  if (j < 0 || j >= state.weapons.length) return;
  const arr = state.weapons;
  const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  renderWeapons();
  save();
}

function toggleWeaponBroken(i) {
  const w = state.weapons[i]; if (!w) return;
  w._broken = !w._broken;
  renderWeapons();
  if (typeof recalcAll === 'function') recalcAll();
  save();
}

// 무기 카드 버튼 앵커 팝업(옵션/룬 공용)
let _weaponPopupEl = null;
function _closeWeaponPopup() {
  if (_weaponPopupEl) { _weaponPopupEl.remove(); _weaponPopupEl = null; document.removeEventListener('click', _weaponPopupOutside, true); }
}
function _weaponPopupOutside(e) { if (_weaponPopupEl && !_weaponPopupEl.contains(e.target)) _closeWeaponPopup(); }
function _openWeaponPopup(ev, html) {
  _closeWeaponPopup();
  const el = document.createElement('div');
  el.className = 'weapon-popup';
  el.innerHTML = html;
  document.body.appendChild(el);
  const btn = ev && ev.currentTarget ? ev.currentTarget : (ev && ev.target);
  const r = (btn && btn.getBoundingClientRect) ? btn.getBoundingClientRect() : { left: 20, bottom: 60 };
  const w = el.offsetWidth || 220, h = el.offsetHeight || 200;
  let left = Math.min(r.left, window.innerWidth - w - 12);
  let top = r.bottom + 4;
  if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
  el.style.left = Math.max(8, left) + 'px';
  el.style.top = top + 'px';
  _weaponPopupEl = el;
  setTimeout(() => document.addEventListener('click', _weaponPopupOutside, true), 0);
}

function weaponOptionsMenu(i, ev) {
  if (ev) ev.stopPropagation();
  const w = state.weapons[i]; if (!w) return;
  const isDropped = !!w._dropped, isHeld = !w._stowed && !isDropped;
  const canGrip = isHeld && (w._dbData?.hands) !== 2 && !w._isShield;
  const rows = [];
  if (isDropped) rows.push(`<button onclick="pickUpWeapon(${i});_closeWeaponPopup()">줍기 <span class="action-glyph">1</span></button>`);
  else if (w._stowed) rows.push(`<button onclick="drawWeapon(${i});_closeWeaponPopup()">꺼내 들기 <span class="action-glyph">1</span></button>`);
  else {
    rows.push(`<button onclick="dropWeapon(${i});_closeWeaponPopup()">떨구기 <span class="action-glyph">F</span></button>`);
    if (canGrip) rows.push(w._twoHand
      ? `<button onclick="toggleGrip(${i});_closeWeaponPopup()">한손으로 잡기 <span class="action-glyph">F</span></button>`
      : `<button onclick="toggleGrip(${i});_closeWeaponPopup()">양손으로 잡기 <span class="action-glyph">1</span></button>`);
  }
  rows.push(`<button onclick="toggleWeaponBroken(${i});_closeWeaponPopup()">${w._broken ? '파손 해제' : '파손 표시'}</button>`);
  rows.push(`<button onclick="_closeWeaponPopup();showInfo('weapon','${(w.name || '').replace(/'/g, "\\'")}')">상세 정보</button>`);
  _openWeaponPopup(ev, `<div class="wpop-title">옵션</div>${rows.join('')}`);
}

function weaponRunesPopup(i, ev) {
  if (ev) ev.stopPropagation();
  const w = state.weapons[i]; if (!w) return;
  const eqIdx = w._fromEquip;
  if (eqIdx === undefined || eqIdx === null) {
    _openWeaponPopup(ev, `<div class="wpop-title">룬</div><div class="wpop-note">이 무기는 장비 목록과 연결되어 있지 않아 룬을 부착할 수 없습니다. 장비 탭에서 획득한 무기에만 룬을 새길 수 있습니다.</div>`);
    return;
  }
  const attached = (typeof _getAttachedRunes === 'function') ? _getAttachedRunes(eqIdx) : [];
  const attHtml = attached.length ? attached.map(r => {
    const ri = state.equip.indexOf(r);
    return `<div class="wpop-rune"><span>${r.name}</span><button onclick="detachRune(${ri});_closeWeaponPopup()">해제</button></div>`;
  }).join('') : '<div class="wpop-note">부착된 룬이 없습니다.</div>';
  const avail = state.equip.map((e, idx) => ({ e, idx })).filter(x => x.e._isRune && x.e._runeData?.attachTo === 'weapon' && (x.e._attachedTo === null || x.e._attachedTo === undefined));
  const availHtml = avail.length ? avail.map(x => `<div class="wpop-rune"><span>${x.e.name}</span><button onclick="attachRune(${x.idx},${eqIdx});_closeWeaponPopup()">부착</button></div>`).join('') : '<div class="wpop-note">보유한 무기 룬이 없습니다. 장비 탭에서 룬을 구매·획득하세요.</div>';
  _openWeaponPopup(ev, `<div class="wpop-title">룬 관리 — ${w.name || '무기'}</div><div class="wpop-sec">부착됨</div>${attHtml}<div class="wpop-sec">보유 룬</div>${availHtml}`);
}


function addEquip(data) {
  if (typeof isOverloaded === 'function' && isOverloaded()) {
    alert('소지 한계 초과! 더 이상 아이템을 추가할 수 없습니다.\n(최대 부피 = 근력 수정치 + 10)');
    return;
  }
  const d = data || {name:'',qty:1,bulk:0};
  state.equip.push(d);
  renderEquip();
}

// ═══════════════════════════════════════════════
//  RUNE ATTACHMENT SYSTEM
// ═══════════════════════════════════════════════

function _getAttachedRunes(equipIdx) {
  return state.equip.filter(e => e._isRune && e._attachedTo === equipIdx);
}

function _getAttachedRuneIndices(equipIdx) {
  const res = [];
  state.equip.forEach((e,i) => { if (e._isRune && e._attachedTo === equipIdx) res.push(i); });
  return res;
}

function attachRune(runeIdx, targetIdx) {
  const rune = state.equip[runeIdx];
  const target = state.equip[targetIdx];
  if (!rune || !target || !rune._isRune) return;

  const rd = rune._runeData;
  if (!rd) return;

  // 카테고리 검증
  if (rd.attachTo !== target._type) {
    alert(`이 룬은 ${rd.attachTo === 'weapon' ? '무기' : rd.attachTo === 'armor' ? '갑옷' : '방패'}에만 부착할 수 있습니다.`);
    return;
  }

  // 같은 유형 룬 중복 방지 (potency 2개 등)
  const existing = _getAttachedRunes(targetIdx);
  if (rd.runeType === 'property') {
    // 속성 룬은 여러 개 허용 — 최대 개수 = 부착된 잠재력 룬 수치(PF2e). 동일 슬러그 중복만 차단.
    const pot = existing.find(r => r._runeData?.runeType === 'potency');
    const maxProp = pot ? (pot._runeData.runeValue || 0) : 0;
    const propRunes = existing.filter(r => r._runeData?.runeType === 'property');
    if (propRunes.some(r => r.name === rune.name)) { alert(`이미 같은 속성 룬(${rune.name})이 새겨져 있습니다.`); return; }
    if (propRunes.length >= maxProp) { alert(`속성 룬은 잠재력 룬 수치(${maxProp})만큼만 새길 수 있습니다. 먼저 잠재력 룬을 올리세요.`); return; }
  } else {
    // 기본 룬(잠재력/강타/탄력/보스/가시)은 유형당 하나.
    const dup = existing.find(r => r._runeData?.runeType === rd.runeType);
    if (dup) { alert(`이미 같은 유형의 룬(${dup.name})이 부착되어 있습니다. 먼저 해제하세요.`); return; }
  }

  rune._attachedTo = targetIdx;
  applyAttachedRunes(targetIdx);
  renderEquip();
  renderWeapons();
  recalcAll();
  save();
}

function detachRune(runeIdx) {
  const rune = state.equip[runeIdx];
  if (!rune || !rune._isRune) return;
  const oldTarget = rune._attachedTo;
  rune._attachedTo = null;
  if (oldTarget !== null && oldTarget !== undefined) {
    applyAttachedRunes(oldTarget);
  }
  renderEquip();
  renderWeapons();
  recalcAll();
  save();
}

function applyAttachedRunes(equipIdx) {
  const target = state.equip[equipIdx];
  if (!target) return;
  const runes = _getAttachedRunes(equipIdx);

  if (target._type === 'weapon') {
    const w = state.weapons.find(w => w._fromEquip === equipIdx);
    if (w) {
      w._potency = 0; w._striking = 0; w._runeDamage = []; w._runeNotes = [];
      runes.forEach(r => {
        const rd = r._runeData;
        if (rd.runeType === 'potency') w._potency = rd.runeValue;
        else if (rd.runeType === 'striking') w._striking = rd.runeValue;
        else if (rd.runeType === 'property') {
          if (rd.damage) w._runeDamage.push({ dice: rd.damage.dice, type: rd.damage.type });
          if (rd.persistent) w._runeDamage.push({ dice: rd.persistent.dice, type: rd.persistent.type, persistent: true, on: rd.persistent.on || 'hit' });
          if (r.name) w._runeNotes.push(r.name);  // 룬 이름(기계적 정체성)만 표시 — 효과 프로즈는 룬 본문(desc)이 단일 소스
        }
      });
    }
  }

  if (target._type === 'armor') {
    // 저항은 renderResistances가 착용 방어구 룬에서 직접 재파생(출처 기반) — 여기서 스냅샷 수집 안 함.
    state.armorPotency = 0; state.armorResilient = 0; state.armorRuneNotes = [];
    runes.forEach(r => {
      const rd = r._runeData;
      if (rd.runeType === 'potency') state.armorPotency = rd.runeValue;
      else if (rd.runeType === 'resilient') state.armorResilient = rd.runeValue;
      else if (rd.runeType === 'property') {
        if (r.name) state.armorRuneNotes.push(r.name);  // 룬 이름만 — 효과 프로즈는 룬 본문(desc)이 단일 소스
      }
    });
  }

  if (target._type === 'shield') {
    // 방패 보스/스파이크: 무기카드 피해 반영
    const sw = state.weapons.find(w => w._fromEquip === equipIdx && w._isShield);
    if (sw) {
      const boss = runes.find(r => r._runeData?.runeType === 'boss');
      const spikes = runes.find(r => r._runeData?.runeType === 'spikes');
      if (spikes) { sw.dmg = '1d6 P'; sw.name = target.name + ' (스파이크)'; }
      else if (boss) { sw.dmg = '1d6 B'; sw.name = target.name + ' (보스)'; }
      else { sw.dmg = ''; sw.name = target.name; }
    }
  }
}

// 룬 인덱스 재정렬 (equip splice 시)
function _reindexRuneAttachments(removedIdx) {
  state.equip.forEach(e => {
    if (e._isRune && e._attachedTo !== null && e._attachedTo !== undefined) {
      if (e._attachedTo === removedIdx) e._attachedTo = null;
      else if (e._attachedTo > removedIdx) e._attachedTo--;
    }
  });
}

// 드래그앤드롭 상태
let _dragRuneIdx = null;
let _dragGhost = null;

function _initRuneDrag(runeIdx, ev) {
  _dragRuneIdx = runeIdx;
  // 데스크톱
  if (ev.dataTransfer) {
    ev.dataTransfer.setData('text/plain', runeIdx);
    ev.dataTransfer.effectAllowed = 'move';
  }
}

function _onRuneDragOver(ev) {
  ev.preventDefault();
  if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
  ev.currentTarget.classList.add('rune-drop-highlight');
}

function _onRuneDragLeave(ev) {
  ev.currentTarget.classList.remove('rune-drop-highlight');
}

function _onRuneDrop(targetIdx, ev) {
  ev.preventDefault();
  ev.currentTarget.classList.remove('rune-drop-highlight');
  const rIdx = _dragRuneIdx !== null ? _dragRuneIdx : parseInt(ev.dataTransfer?.getData('text/plain'));
  if (rIdx !== null && !isNaN(rIdx)) {
    attachRune(rIdx, targetIdx);
  }
  _dragRuneIdx = null;
}

// 모바일 터치 드래그
function _initRuneTouchDrag(runeIdx, ev) {
  ev.preventDefault();
  _dragRuneIdx = runeIdx;
  const touch = ev.touches[0];
  _dragGhost = document.createElement('div');
  _dragGhost.className = 'rune-drag-ghost';
  _dragGhost.textContent = state.equip[runeIdx]?.name || '룬';
  _dragGhost.style.left = touch.clientX + 'px';
  _dragGhost.style.top = touch.clientY + 'px';
  document.body.appendChild(_dragGhost);

  // 드롭 대상 하이라이트
  document.querySelectorAll('.equip-row[data-equip-idx]').forEach(el => el.classList.add('rune-drop-candidate'));
}

function _onRuneTouchMove(ev) {
  if (_dragGhost && ev.touches[0]) {
    _dragGhost.style.left = ev.touches[0].clientX + 'px';
    _dragGhost.style.top = (ev.touches[0].clientY - 20) + 'px';
  }
}

function _onRuneTouchEnd(ev) {
  if (_dragGhost) { _dragGhost.remove(); _dragGhost = null; }
  document.querySelectorAll('.rune-drop-candidate,.rune-drop-highlight').forEach(el => {
    el.classList.remove('rune-drop-candidate','rune-drop-highlight');
  });
  if (_dragRuneIdx === null) return;

  const touch = ev.changedTouches?.[0];
  if (touch) {
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const row = el?.closest('.equip-row[data-equip-idx]');
    if (row) {
      const targetIdx = parseInt(row.dataset.equipIdx);
      if (!isNaN(targetIdx)) attachRune(_dragRuneIdx, targetIdx);
    }
  }
  _dragRuneIdx = null;
}

// ── 장비 탭 내부 탭 전환 (인벤토리/배낭/제조법) ──
function switchEquipInvTab(tab) {
  ['main','container','formula'].forEach(t => {
    const tabEl = document.getElementById('equip-inv-tab-'+t);
    const contentEl = document.getElementById('equip-inv-content-'+t);
    if (tabEl) tabEl.classList.toggle('active', tab===t);
    if (contentEl) contentEl.style.display = tab===t ? '' : 'none';
  });
  // 배낭 빈 메시지 토글
  const emptyMsg = document.getElementById('container-empty-msg');
  if (emptyMsg) emptyMsg.style.display = (state.containers && state.containers.length > 0) ? 'none' : '';
}

// 아이템 인벤토리 카테고리 판정
function _getInvCat(e) {
  if (e._isRune) return 'gear';
  if (e._type === 'weapon' || e._type === 'shield') return 'weapon-shield';
  if (e._type === 'armor') return 'armor';
  if (e._invCat === 'consumable') return 'consumable';
  if (e._invCat === 'ammo') return 'ammo';
  if (e._invCat === 'treasure') return 'treasure';
  return 'gear';
}

const INV_CATEGORIES = [
  {id:'weapon-shield', label:'무기 및 방패', icon:'\u2694',     createType:'weapon'},
  {id:'armor',         label:'갑옷',         icon:'\uD83D\uDEE1', createType:'armor'},
  {id:'gear',          label:'장비',         icon:'\uD83C\uDFD2', createType:'gear'},
  {id:'consumable',    label:'소모품',       icon:'\uD83E\uDDEA', createType:'gear'},
  {id:'ammo',          label:'탄환',         icon:'\u27B3',      createType:'gear'},
  {id:'treasure',      label:'보물',         icon:'\uD83D\uDC8E', createType:'gear'},
];

function renderEquip() {
  const list = document.getElementById('equip-list');
  list.innerHTML = '';
  const hasContainers = state.containers && state.containers.length > 0;

  // 부착된 룬 인덱스 수집
  const attachedRuneIdxs = new Set();
  state.equip.forEach((e,i) => { if (e._isRune && e._attachedTo !== null && e._attachedTo !== undefined) attachedRuneIdxs.add(i); });

  // 카테고리별 분류
  const groups = {};
  state.equip.forEach((e,i) => {
    if (attachedRuneIdxs.has(i)) return;
    const cat = _getInvCat(e);
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(i);
  });

  // 카테고리 순서대로 렌더 (주문 탭 spell-rank 스타일)
  INV_CATEGORIES.forEach(cat => {
    if (cat.id === 'weapon-shield' || cat.id === 'armor') return;   // 무기·방패=무기 탭, 갑옷=방어 탭에서 관리(장비 탭 제외). 부피는 equip에 남아 계속 계산됨.
    const idxs = groups[cat.id] || [];

    const section = document.createElement('div');
    section.className = 'equip-cat-section';

    const hdr = document.createElement('div');
    hdr.className = 'equip-cat-header';
    hdr.innerHTML = `${cat.icon} ${cat.label} <span style="font-size:10px;font-weight:400;color:var(--text2);">${idxs.length}</span>`;
    // + 생성 버튼
    const addBtn = document.createElement('span');
    addBtn.className = 'equip-cat-add';
    addBtn.textContent = '+';
    addBtn.onclick = () => openCustomCreateModal(cat.createType, cat.id);
    hdr.appendChild(addBtn);
    section.appendChild(hdr);

    if (idxs.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'equip-empty';
      empty.innerHTML = `\u2014`;
      section.appendChild(empty);
    } else {
      idxs.forEach(i => {
        const e = state.equip[i];
        _renderEquipRow(section, e, i, hasContainers);
      });
    }
    list.appendChild(section);
  });

  recalcBulk();
}

function _renderEquipRow(list, e, i, hasContainers) {
  const row = document.createElement('div');
  const eqType = e._type === 'weapon' ? 'weapon' : (e._type === 'armor' ? 'armor' : (e._type === 'shield' ? 'shield' : 'gear'));
  const eqEscName = (e.name||'').replace(/'/g,"\\'");
  const bulkDisplay = e.bulk === 'L' ? 'L' : (e.bulk || '\u2014');

  // 룬이면 드래그 가능
  const isUnattachedRune = e._isRune && (e._attachedTo === null || e._attachedTo === undefined);
  if (isUnattachedRune) {
    row.draggable = true;
    row.addEventListener('dragstart', ev => _initRuneDrag(i, ev));
    row.addEventListener('touchstart', ev => _initRuneTouchDrag(i, ev), {passive:false});
    row.addEventListener('touchmove', _onRuneTouchMove, {passive:false});
    row.addEventListener('touchend', _onRuneTouchEnd);
  }

  const isDropTarget = e._type === 'weapon' || e._type === 'armor' || e._type === 'shield';
  // 기본값 = 'carried'(휴대). 이전엔 'stowed'라 새로 추가/구버전 저장 장비가 전부 흐림(딤)으로 떴다.
  const hm = e._holdMode || 'carried';
  // FVTT식 카드: 들고/착용=사용중(좌측 강조), 휴대=기본(정상), 보관=흐림, 떨구기=점선, 파손=적색
  const stateCls = hm === 'dropped' ? 'dropped' : (hm === 'stowed' ? 'stowed' : (hm === 'carried' ? '' : 'held'));
  row.className = 'equip-card ' + stateCls + (e._broken ? ' broken' : '') + (isDropTarget ? ' equip-drop-target' : '');
  if (isDropTarget) {
    row.dataset.equipIdx = i;
    row.addEventListener('dragover', _onRuneDragOver);
    row.addEventListener('dragleave', _onRuneDragLeave);
    row.addEventListener('drop', ev => _onRuneDrop(i, ev));
  }

  const isArmor = e._type === 'armor';
  const isTwoOnly = e._type === 'weapon' && e._data && e._data.hands === 2;
  const HOLD_LABEL = { carried:'휴대', stowed:'보관', one:'한손', two:'양손', worn:'착용', dropped:'떨어뜨림' };

  let holdSelectHtml = _chipSel(`<select class="equip-hold-select${(hm==='one'||hm==='two'||hm==='worn')?' active':''}" onchange="changeHoldMode(${i},this.value)">
    <option value="carried"${hm==='carried'?' selected':''}>휴대</option>
    <option value="stowed"${hm==='stowed'?' selected':''}>보관</option>
    ${!isTwoOnly ? `<option value="one"${hm==='one'?' selected':''}>한손 들기</option>` : ''}
    <option value="two"${hm==='two'?' selected':''}>두손 들기</option>
    ${isArmor ? `<option value="worn"${hm==='worn'?' selected':''}>장착</option>` : ''}
    <option value="dropped"${hm==='dropped'?' selected':''}>떨구기</option>
  </select>`);

  const moveHtml = hasContainers ? _chipSel(`<select onchange="if(this.value!=='')moveToContainer(${i},parseInt(this.value));this.value=''">
      ${state.containers.map((c,ci) => `<option value="${ci}">${containerLabel(c.name)}에 넣기</option>`).join('')}
    </select>`, { icon: '⇥', cls: 'chip-sel-move' }) : '';

  const iconHtml = iconImg('equipment', e) || '<span class="equip-fig-ph">▫</span>';

  row.innerHTML = `
    <div class="equip-card-fig">${iconHtml}</div>
    <div class="equip-card-main" onclick="toggleEquipInline(this,${i})">
      <div class="equip-card-name">${e._broken?'파손된 ':''}${e.name||'아이템'}</div>
      <div class="equip-card-sub"><span class="equip-tag hold">${HOLD_LABEL[hm]||HOLD_LABEL.stowed}</span><span class="equip-tag">부피 ${bulkDisplay}</span></div>
    </div>
    <div class="equip-card-ctrls">
      ${holdSelectHtml}
      <span class="equip-qty"><button class="qty-btn" onclick="event.stopPropagation();changeQty(${i},-1)">−</button><b>${e.qty||1}</b><button class="qty-btn" onclick="event.stopPropagation();changeQty(${i},1)">+</button></span>
      ${moveHtml}
    </div>`;
  list.appendChild(row);

  // 부착된 룬 (카드 하단 전체폭 행으로 펼침)
  const attachedIdxs = _getAttachedRuneIndices(i);
  attachedIdxs.forEach(ri => {
    const r = state.equip[ri];
    if (!r) return;
    const runeRow = document.createElement('div');
    runeRow.className = 'equip-rune-attached';
    runeRow.innerHTML = `
      <span style="flex:1;min-width:0;font-size:11px;display:inline-flex;align-items:center;cursor:pointer;" onclick="showInfo('rune','${(r.name||'').replace(/'/g,"\\'")}')">${iconImg('equipment', r, 'ico-sm')||'<pf-icon name=star></pf-icon> '}<span style="color:var(--accent);white-space:nowrap;flex-shrink:0;">${r.name||'룬'}</span><span style="font-size:9px;color:var(--text2);margin-left:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;">${r._runeData?.desc||''}</span></span>
      <button class="equip-toggle" onclick="event.stopPropagation();detachRune(${ri})" style="flex-shrink:0;font-size:9px;padding:2px 8px;">해제</button>`;
    row.appendChild(runeRow);
  });
}

function toggleBroken(i) {
  const item = state.equip[i];
  item._broken = !item._broken;
  // 장착된 무기 파손 상태 동기화
  if (item._equipped && item._type === 'weapon') {
    const wIdx = state.weapons.findIndex(w => w._fromEquip === i);
    if (wIdx >= 0) state.weapons[wIdx]._broken = item._broken;
    renderWeapons();
  }
  // 장착된 갑옷/방패 파손 → AC 재계산
  if (item._equipped && (item._type === 'armor' || item._type === 'shield')) {
    renderArmorCard();
    renderShieldCard();
    recalcAC();
  }
  renderEquip();
  renderWeapons();
  save();
}

function moveToContainer(itemIdx, ci) {
  if (!state.containers || ci < 0 || ci >= state.containers.length) return;
  const item = state.equip[itemIdx];
  if (!item) return;
  // 장착 해제 후 이동
  if (item._equipped) { toggleEquip(itemIdx); }
  // 전체 데이터 그대로 이동
  state.containers[ci].items.push({...item});
  state.equip.splice(itemIdx, 1);
  // 앞쪽 물건을 수납한 뒤에도 무기와 룬이 같은 장비를 가리켜야 한다.
  state.weapons.forEach(w => { if (w._fromEquip > itemIdx) w._fromEquip--; });
  _reindexRuneAttachments(itemIdx);
  renderEquip();
  renderContainers();
  save();
}

function moveFromContainer(ci, ii, target) {
  if (!state.containers) return;
  const item = state.containers[ci].items[ii];
  if (!item) return;
  if (target === 'main') {
    state.equip.push({...item});
  } else {
    const tci = parseInt(target);
    if (tci >= 0 && tci < state.containers.length) {
      state.containers[tci].items.push({...item});
    }
  }
  state.containers[ci].items.splice(ii, 1);
  renderEquip();
  renderContainers();
  save();
}

function changeQty(i, delta) {
  const item = state.equip[i];
  if (!item) return;
  const newQty = (item.qty || 1) + delta;
  if (newQty <= 0) {
    if (confirm(item.name + '을(를) 제거하시겠습니까?')) {
      removeEquip(i);
    }
    return;
  }
  item.qty = newQty;
  renderEquip();
  save();
}

// ── 장비 상태 변경 (5가지: stowed/one/two/worn/dropped) ──
function changeHoldMode(i, newMode) {
  const item = state.equip[i];
  if (!item) return;
  const oldMode = item._holdMode || 'carried';
  if (oldMode === newMode) return;

  const wasHeld = oldMode === 'one' || oldMode === 'two';
  const willHold = newMode === 'one' || newMode === 'two';
  const wasWorn = oldMode === 'worn';
  const willWear = newMode === 'worn';

  // ── 이전 상태 해제 ──
  if (wasHeld && !willHold) {
    _unequipFromWeaponTab(item, i);
  }
  if (wasWorn && !willWear) {
    _unwearArmor(item);
  }
  if (wasHeld && item._type === 'shield' && !willHold) {
    _unequipShield();
  }

  // ── 새 상태 적용 ──
  item._holdMode = newMode;
  // 하위 호환
  item._equipped = willHold || willWear;

  if (willHold) {
    const isTwoHand = newMode === 'two';
    if (item._type === 'weapon' && item._data) {
      // 기존 무기탭 카드가 이미 있으면 그립만 변경
      const existW = state.weapons.find(w => w._fromEquip === i);
      if (existW) {
        existW._twoHand = isTwoHand;
        existW._stowed = false;
        existW._dropped = false;
      } else {
        const w = item._data;
        addWeapon({name: w.name_ko, dmg: w.damage||'', traits: (w.traits||[]).join(', '), _dbData: w, category: w.category, range: w.range, _fromEquip:i, _broken: item._broken||false, _twoHand: isTwoHand});
      }
    }
    if (item._type === 'shield' && item._data) {
      _equipShield(item._data);
      // 방패도 무기탭에 카드 추가
      const existS = state.weapons.find(w => w._fromEquip === i);
      if (!existS) {
        const s = item._data;
        addWeapon({name: s.name_ko, dmg: '', traits:'', _dbData: null, _isShield: true, category:'shield', _fromEquip:i, _broken: item._broken||false, _twoHand: isTwoHand});
      } else {
        existS._twoHand = isTwoHand;
        existS._stowed = false;
        existS._dropped = false;
      }
    }
  }

  if (willWear && item._type === 'armor' && item._data) {
    _wearArmor(item._data);
  }

  renderEquip();
  renderWeapons();
  recalcAll();
  save();
}

function _equipShield(s) {
  const nameEl = document.getElementById('shield-name');
  const acEl = document.getElementById('shield-ac');
  const hardEl = document.getElementById('shield-hard');
  const hpEl = document.getElementById('shield-hp');
  const hpCurEl = document.getElementById('shield-hp-cur');
  if (nameEl) nameEl.value = s.name_ko;
  if (acEl) acEl.value = s.ac_bonus||0;
  if (hardEl) hardEl.value = s.hardness||0;
  if (hpEl) hpEl.value = s.hp||0;
  if (hpCurEl) hpCurEl.value = s.hp||0;
  state.shieldStowed = false;
  renderShieldCard();
  updateShieldGauge();
}

function _unequipShield() {
  const nameEl = document.getElementById('shield-name');
  const acEl = document.getElementById('shield-ac');
  const hardEl = document.getElementById('shield-hard');
  const hpEl = document.getElementById('shield-hp');
  const hpCurEl = document.getElementById('shield-hp-cur');
  if (nameEl) nameEl.value = '';
  if (acEl) acEl.value = 0;
  if (hardEl) hardEl.value = 0;
  if (hpEl) hpEl.value = 0;
  if (hpCurEl) hpCurEl.value = 0;
  state.shieldStowed = false;
  renderShieldCard();
  updateShieldGauge();
}

function _wearArmor(a) {
  const nameEl = document.getElementById('armor-name');
  const acEl = document.getElementById('armor-ac');
  const dexEl = document.getElementById('armor-dex');
  if (nameEl) nameEl.value = a.name_ko;
  if (acEl) acEl.value = a.ac_bonus||0;
  if (dexEl) dexEl.value = a.dex_cap!==null && a.dex_cap!==undefined ? a.dex_cap : '-';
  const cpEl = document.getElementById('armor-check-pen');
  const spEl = document.getElementById('armor-speed-pen');
  const srEl = document.getElementById('armor-str-req');
  if (cpEl) cpEl.value = a.check_penalty||0;
  if (spEl) spEl.value = a.speed_penalty||0;
  if (srEl) srEl.value = a.strength||0;
  state.armorPotency = 0; state.armorResilient = 0; state.armorStowed = false;
  renderArmorCard();
  recalcAC();
}

function _unwearArmor() {
  const nameEl = document.getElementById('armor-name');
  const acEl = document.getElementById('armor-ac');
  const dexEl = document.getElementById('armor-dex');
  if (nameEl) nameEl.value = '';
  if (acEl) acEl.value = 0;
  const cpEl = document.getElementById('armor-check-pen');
  const spEl = document.getElementById('armor-speed-pen');
  const srEl = document.getElementById('armor-str-req');
  if (cpEl) cpEl.value = 0;
  if (spEl) spEl.value = 0;
  if (srEl) srEl.value = 0;
  if (dexEl) dexEl.value = '-';
  state.armorPotency = 0; state.armorResilient = 0; state.armorStowed = false;
  renderArmorCard();
  recalcAC();
}

function _unequipFromWeaponTab(item, equipIdx) {
  const wIdx = state.weapons.findIndex(w => w._fromEquip === equipIdx);
  if (wIdx >= 0) { state.weapons.splice(wIdx, 1); renderWeapons(); }
}

// 하위호환: 기존 toggleEquip 호출 → changeHoldMode 으로 위임
function toggleEquip(i) {
  const item = state.equip[i];
  if (!item) return;
  const cur = item._holdMode || 'stowed';
  if (cur === 'stowed') {
    // 기본 장착: 무기/방패→한손 들기, 갑옷→장착
    if (item._type === 'armor') changeHoldMode(i, 'worn');
    else changeHoldMode(i, 'one');
  } else {
    changeHoldMode(i, 'stowed');
  }
}

// 구 누적 버그 복구(v0.319 이전): 갑옷/방패/무기 「변경」이 이전 것을 안 지워 유령 인스턴스가 쌓였다.
//   이 유령들은 UI 어디에도 안 뜨는데(갑옷/방패=착용분만 표시) 부피만 먹어 과적→시트 봉인을 유발.
//   ★규칙: UI에 표시되는 것만 남기고 나머지 유령 무기/갑옷/방패 equip을 전부 제거.
//     - 갑옷/방패 = 착용 중(_equipped)인 것만 표시 → 그것만 유지(착용 없으면 전부 유령).
//     - 무기 = 무기 탭 카드(state.weapons[]._fromEquip)가 가리키는 것만 표시 → 카드 없는 무기 equip은 유령.
//     - 룬·일반 장비(포션·보물 등)는 항상 유지. 유령에 붙어있던 룬은 삭제 않고 분리(보존).
//   반환 = 제거된 유령 수. 멱등(다음 로드부터 0).
function _purgeGhostGear() {
  const keep = new Set();
  const ai = _wornArmorEquipIdx();  if (ai >= 0) keep.add(ai);
  const si = _wornShieldEquipIdx(); if (si >= 0) keep.add(si);
  state.weapons.forEach(w => { if (w && w._fromEquip != null) keep.add(w._fromEquip); });
  const _isGear = e => e && (e._type === 'weapon' || e._type === 'armor' || e._type === 'shield');
  if (!state.equip.some((e, i) => _isGear(e) && !keep.has(i))) return 0;
  const oldToNew = {}; const survivors = []; let removed = 0;
  state.equip.forEach((e, i) => {
    if (_isGear(e) && !keep.has(i)) {
      removed++;
      state.equip.forEach(r => { if (r._isRune && r._attachedTo === i) r._attachedTo = null; }); // 유령 룬 분리(보존)
    } else {
      oldToNew[i] = survivors.length; survivors.push(e);
    }
  });
  survivors.forEach(e => { if (e._isRune && e._attachedTo != null) e._attachedTo = (oldToNew[e._attachedTo] ?? null); });
  state.weapons.forEach(w => { if (w && w._fromEquip != null && oldToNew[w._fromEquip] != null) w._fromEquip = oldToNew[w._fromEquip]; });
  state.equip = survivors;
  return removed;
}

function removeEquip(i) {
  const item = state.equip[i];
  // 들고 있거나 장착 중이면 먼저 해제
  if (item) {
    const hm = item._holdMode || 'stowed';
    if (hm !== 'stowed' && hm !== 'dropped') changeHoldMode(i, 'stowed');
  }
  // 부착된 룬 해제
  if (item && !item._isRune) {
    state.equip.forEach(e => { if (e._isRune && e._attachedTo === i) e._attachedTo = null; });
  }
  // 룬 제거 시 대상 장비 효과 재적용
  if (item && item._isRune && item._attachedTo !== null && item._attachedTo !== undefined) {
    const tgt = item._attachedTo;
    item._attachedTo = null;
    // splice 전에 적용해야 인덱스 유효
  }
  state.equip.splice(i,1);
  // 인덱스 재정렬
  state.weapons.forEach(w => { if (w._fromEquip > i) w._fromEquip--; });
  _reindexRuneAttachments(i);
  // 모든 부착 룬 효과 재적용
  state.equip.forEach((e,ei) => {
    if ((e._type === 'weapon' || e._type === 'armor' || e._type === 'shield') && _getAttachedRunes(ei).length > 0) {
      applyAttachedRunes(ei);
    }
  });
  renderEquip();
  save();
}

// ── 컨테이너 (서브 인벤토리) ──
function containerLabel(name) {
  const text = document.createElement('span');
  text.textContent = name;
  return text.innerHTML;
}
let sortContainersByName = false;
function editMobileContainer(index) {
  const dialog = document.getElementById('mobile-container');
  const form = dialog.querySelector('form');
  const fields = form.elements;
  const bag = state.containers?.[index];
  fields.bagName.value = bag ? bag.name : '이름 없는 수납함';
  fields.ignoreBulk.checked = !!bag?.ignoreBulk;
  fields.sorted.checked = sortContainersByName;
  const del = document.getElementById('bag-delete');
  del.hidden = !bag;
  del.onclick = () => {
    if (bag && removeContainer(index)) dialog.close();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const name = fields.bagName.value.trim();
    if (!name) { fields.bagName.focus(); return; }
    const changes = {name, ignoreBulk:fields.ignoreBulk.checked};
    if (bag) Object.assign(bag, changes);
    else (state.containers ||= []).push({...changes,items:[]});
    sortContainersByName = fields.sorted.checked;
    dialog.close();
    renderContainers();
    renderEquip();
    recalcAll();
    save();
  };
  dialog.showModal();
}
function addContainer() {
  if (window.innerWidth <= 900) return editMobileContainer();
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'container-add';
  document.getElementById('modal-title').textContent = '배낭 추가';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = 'none';
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = 'none';
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.display = ''; listEl.style.width = '100%'; listEl.style.borderRight = 'none'; }
  const detail = document.getElementById('modal-detail');
  if (detail) detail.style.display = 'none';
  const modalEl = document.querySelector('#modal-overlay .modal');
  if (modalEl && window.innerWidth > 900) { modalEl.style.maxWidth = '420px'; modalEl.style.height = 'auto'; }

  const container = document.getElementById('modal-options');
  const presets = [
    {name:'배낭', bulk:1, desc:'일반적인 모험가 배낭.'},
    {name:'벨트 주머니', bulk:'L', desc:'허리에 차는 작은 주머니.'},
    {name:'자루', bulk:'L', desc:'물건을 넣는 간단한 자루.'},
    {name:'허리 가방', bulk:'L', desc:'허리에 착용하는 가방.'},
  ];
  container.innerHTML = `<div style="padding:16px;">
    <div style="font-size:12px;color:var(--text2);margin-bottom:12px;">배낭 유형을 선택하거나 직접 입력하세요.</div>
    ${presets.map(p => `<div class="opt-row" style="cursor:pointer;" onclick="createContainer('${p.name}')">
      <div class="opt-row-icon"><pf-icon name=pack></pf-icon></div>
      <span class="opt-row-name">${p.name}</span>
      <span style="font-size:10px;color:var(--text2);">${p.desc}</span>
    </div>`).join('')}
    <hr class="divider" style="margin:12px 0;">
    <div style="display:flex;gap:6px;margin-bottom:8px;">
      <input id="container-custom-name" placeholder="직접 입력..." style="flex:1;background:var(--bg3);border:1px solid var(--border2);color:var(--text);padding:8px;border-radius:4px;font-size:13px;"
        onkeydown="if(event.key==='Enter')createContainer(this.value)">
      <button onclick="createContainer(document.getElementById('container-custom-name').value)" style="padding:8px 16px;background:var(--accent);color:#000;border:none;border-radius:4px;cursor:pointer;font-size:13px;font-weight:600;">추가</button>
    </div>
    <label style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--text2);cursor:pointer;">
      <input type="checkbox" id="container-ignore-bulk" style="accent-color:var(--accent);width:16px;height:16px;">
      이 배낭 안의 아이템 부피를 총 부피에 포함하지 않음
    </label>
  </div>`;
}

function createContainer(name) {
  if (!name) return;
  if (!state.containers) state.containers = [];
  const ignoreBulk = document.getElementById('container-ignore-bulk')?.checked || false;
  state.containers.push({name, items:[], ignoreBulk});
  renderContainers();
  renderEquip(); // 이동 드롭다운 갱신
  save();
  closeModal();
}

function addContainerItem(ci) {
  const name = prompt('아이템 이름:');
  if (!name) return;
  state.containers[ci].items.push({name, qty:1, bulk:0});
  renderContainers();
  save();
}

function changeContainerQty(ci, ii, delta) {
  const item = state.containers[ci].items[ii];
  if (!item) return;
  const newQty = (item.qty || 1) + delta;
  if (newQty <= 0) {
    if (confirm(item.name + '을(를) 제거하시겠습니까?')) {
      removeContainerItem(ci, ii);
    }
    return;
  }
  item.qty = newQty;
  renderContainers();
  save();
}

function removeContainerItem(ci, ii) {
  state.containers[ci].items.splice(ii, 1);
  renderContainers();
  save();
}

function removeContainer(ci) {
  const bag = state.containers[ci];
  const warning = bag.items.length ? ' 안에 든 물건도 함께 삭제됩니다.' : '';
  if (!confirm('「' + bag.name + '」 수납함을 삭제할까요?' + warning)) return;
  state.containers.splice(ci, 1);
  renderContainers();
  renderEquip();
  recalcAll();
  save();
  return true;
}

function renderContainers() {
  const el = document.getElementById('container-list');
  if (!el) return;
  if (!state.containers) state.containers = [];
  el.innerHTML = '';
  // 배낭 빈 메시지 토글
  const emptyMsg = document.getElementById('container-empty-msg');
  if (emptyMsg) emptyMsg.style.display = state.containers.length > 0 ? 'none' : '';

  const order = state.containers.map((_,i)=>i);
  if (sortContainersByName) order.sort((i,j)=>state.containers[i].name.localeCompare(state.containers[j].name,'ko'));
  order.forEach(ci => {
    const c = state.containers[ci];
    let html = `<div class="spell-rank-section">
      <div class="spell-rank-header" style="display:flex;justify-content:space-between;align-items:center;text-align:left;">
        <span><span class="pc-only">\uD83D\uDCE6 </span>${containerLabel(c.name)}${c.ignoreBulk ? ' <span style="font-size:9px;font-weight:400;color:var(--text2);">(부피 미적용)</span>' : ''}</span>
        <span class="spell-del" onclick="removeContainer(${ci})" style="cursor:pointer;font-size:12px;">\u2715</span>
      </div>`;
    if (c.items.length === 0) {
      html += `<div class="spell-slot-row"><span class="spell-slot-name empty">\u2014</span></div>`;
    }
    c.items.forEach((item, ii) => {
      const bulkDisplay = item.bulk === 'L' ? 'L' : (item.bulk || '\u2014');
      const eqEscName = (item.name||'').replace(/'/g,"\\'");
      const eqType = item._type === 'weapon' ? 'weapon' : (item._type === 'armor' ? 'armor' : (item._type === 'shield' ? 'shield' : 'gear'));
      html += `<div class="spell-slot-row">
        <span class="spell-slot-name" style="color:${item._broken?'var(--red-light)':'var(--text)'}" onclick="showInfo('${eqType}','${eqEscName}')">${item._broken?'\uD30C\uC190\uB41C ':''}${item.name}</span>
        <span style="width:30px;text-align:center;font-size:10px;color:var(--text2);">${bulkDisplay}</span>
        <span style="width:70px;display:flex;align-items:center;justify-content:center;gap:2px;">
          <button class="qty-btn" onclick="event.stopPropagation();changeContainerQty(${ci},${ii},-1)">\u2212</button>
          <span style="min-width:16px;text-align:center;font-size:13px;font-weight:600;color:var(--text);">${item.qty||1}</span>
          <button class="qty-btn" onclick="event.stopPropagation();changeContainerQty(${ci},${ii},1)">+</button>
        </span>
        <span style="width:28px;text-align:center;">
          ${_chipSel(`<select onchange="if(this.value!=='')moveFromContainer(${ci},${ii},this.value);this.value=''">
            <option value="main">꺼내기 (인벤토리로)</option>
            ${state.containers.map((cc,cci) => cci !== ci ? `<option value="${cci}">${containerLabel(cc.name)}에 넣기</option>` : '').join('')}
          </select>`, { icon: '⇥', cls: 'chip-sel-move' })}
        </span>
      </div>`;
    });
    html += `<div class="mobile-only bag-edit"><button onclick="editMobileContainer(${ci})">수납함 편집</button></div></div>`;
    el.insertAdjacentHTML('beforeend', html);
  });
}

// ── 제조법 (레시피) ──
function addFormula() {
  openEquipBrowse('all');
  modalType = 'formula-pick';
  document.getElementById('modal-title').textContent = '제조법 추가';
}

function recordFormula(name) {
  if (!name) return;
  if (!state.formulas) state.formulas = [];
  if (state.formulas.some(f => f.name === name)) {
    alert(name + ' 제조법은 이미 기록되어 있습니다.');
    return;
  }
  state.formulas.push({name, level: 1});
  renderFormulas();
  save();
  closeModal();
}

function addFormulaManual() {
  const name = prompt('제조법 이름 (아이템 이름):');
  if (!name) return;
  if (!state.formulas) state.formulas = [];
  if (!state.formulas.some(f => f.name === name)) {
    state.formulas.push({name, level:1});
    renderFormulas();
    save();
  }
}

function addFormulaByName(name, level) {
  if (!state.formulas) state.formulas = [];
  if (!state.formulas.some(f => f.name === name)) {
    state.formulas.push({name, level: level||1});
    renderFormulas();
    save();
  }
}

function removeFormula(i) {
  if (!state.formulas) return;
  state.formulas.splice(i, 1);
  renderFormulas();
  save();
}

// ── 언어 ──
// v526~ LANGUAGES 객체 배열에서 category로 동적 분류 (id 배열)
const COMMON_LANGUAGES = (typeof LANGUAGES !== 'undefined') ? LANGUAGES.filter(l => l.category === 'common').map(l => l.id) : [];
const UNCOMMON_LANGUAGES = (typeof LANGUAGES !== 'undefined') ? LANGUAGES.filter(l => l.category === 'uncommon').map(l => l.id) : [];
const RARE_LANGUAGES = (typeof LANGUAGES !== 'undefined') ? LANGUAGES.filter(l => l.category === 'rare').map(l => l.id) : [];

// 언어 id → 한글 이름 lookup (UI 표시용) — getLanguage 헬퍼 (cs_calc.js) 사용
function getLanguageKo(id) {
  // 1) 큐레이션 LANGUAGES(정제된 핵심 언어명) 우선
  if (typeof getLanguage === 'function') {
    const lang = getLanguage(id);
    if (lang && lang.name_ko && /[가-힣]/.test(lang.name_ko)) return lang.name_ko;
  }
  // 2) 시스템 용어 글로서리(FVTT 전체 언어 slug→한글) 폴백 — 이국적 언어(므왕기 등) 해소
  if (typeof PF2eAnc !== 'undefined' && PF2eAnc._glossary && PF2eAnc._glossary.languageKo) {
    const ko = PF2eAnc._glossary.languageKo(id);
    if (ko && ko !== id) return ko;
  }
  return id;
}

// 지식(Lore) 주제 영문→한글. 글로서리 큐레이션(배경 부여 지식). 미등재(사용자 커스텀)는 원문 유지.
function getLoreKo(name) {
  if (!name) return name;
  if (typeof PF2eAnc !== 'undefined' && PF2eAnc._glossary && PF2eAnc._glossary.loreKo) {
    return PF2eAnc._glossary.loreKo(name);
  }
  return name;
}

function getMaxLanguages() {
  const intMod = Math.max(0, getMod('int'));
  return 2 + intMod; // 공용어 + 혈통어 + INT 수정치
}

function addLanguage() {
  if (!state.languages) state.languages = [];
  const maxLangs = getMaxLanguages();
  const selected = state.languages;

  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-title').textContent = `언어 선택 (${selected.length}/${maxLangs})`;
  const searchEl = document.getElementById('modal-search');
  if (searchEl) { searchEl.style.display = ''; searchEl.value = ''; }
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) { confirmBtn.style.display = ''; confirmBtn.textContent = '완료'; }
  modalType = 'skill-multi'; // 완료 버튼으로 닫기 위해 skill-multi 사용
  modalSelected = null;

  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) listEl.style.display = '';
  const detail = document.getElementById('modal-detail');
  if (detail) detail.innerHTML = `<div class="modal-detail-empty">${maxLangs}개의 언어를 선택하세요.</div>`;

  renderLanguagePickList();
}

function renderLanguagePickList() {
  if (!state.languages) state.languages = [];
  const maxLangs = getMaxLanguages();
  const selected = state.languages;
  const isFull = selected.length >= maxLangs;
  const q = document.getElementById('modal-search')?.value?.toLowerCase() || '';
  const container = document.getElementById('modal-options');
  container.innerHTML = '';

  // 타이틀 갱신
  const titleEl = document.getElementById('modal-title');
  if (titleEl) titleEl.textContent = `언어 선택 (${selected.length}/${maxLangs})`;

  const addSection = (title, langIds) => {
    // langIds는 LANGUAGES.id 배열. 검색은 한글 이름과 id 양쪽으로
    const items = langIds.filter(id => {
      if (!q) return true;
      const ko = getLanguageKo(id).toLowerCase();
      return id.toLowerCase().includes(q) || ko.includes(q);
    });
    if (items.length === 0) return;
    const header = document.createElement('div');
    header.className = 'opt-section-header';
    header.textContent = title;
    container.appendChild(header);
    items.forEach(id => {
      const isSelected = selected.includes(id);
      const row = document.createElement('div');
      row.className = 'opt-row' + (isSelected ? ' selected' : '');
      if (!isSelected && isFull) row.style.opacity = '0.4';
      row.innerHTML = `
        <div class="opt-row-icon">${isSelected ? '<pf-icon name=check></pf-icon>' : '<pf-icon name=person></pf-icon>'}</div>
        <span class="opt-row-name">${getLanguageKo(id)}</span>`;
      row.style.cursor = (isSelected || !isFull) ? 'pointer' : 'default';
      if (isSelected || !isFull) {
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          if (isSelected) {
            state.languages = state.languages.filter(x => x !== id);
          } else {
            state.languages.push(id);
          }
          renderLanguagePickList();
          renderGrowthPlan();
          save();
        });
      }
      container.appendChild(row);
    });
  };
  addSection('일반 언어', COMMON_LANGUAGES);
  addSection('비일반 언어', UNCOMMON_LANGUAGES);
  addSection('희귀 언어', RARE_LANGUAGES);

  const searchEl = document.getElementById('modal-search');
  if (searchEl && !searchEl._langBound) {
    searchEl.addEventListener('input', renderLanguagePickList);
    searchEl._langBound = true;
  }
}

function removeLanguage(i) {
  if (!state.languages) return;
  state.languages.splice(i, 1);
  renderLanguages();
  save();
}

function renderLanguages() {
  if (!state.languages) state.languages = [];
  const html = state.languages.length === 0
    ? '<div style="font-size:10px;color:var(--text2);text-align:center;padding:4px;">언어를 추가하세요</div>'
    : state.languages.map((id, i) =>
      `<div style="display:flex;align-items:center;gap:4px;padding:2px 4px;font-size:12px;border-bottom:1px solid var(--border);">
        <span style="flex:1;color:var(--text);">${getLanguageKo(id)}</span>
        <span class="spell-del" onclick="removeLanguage(${i})" style="cursor:pointer;">×</span>
      </div>`).join('');
  ['language-list','language-list-mobile'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  });
}

function renderFormulas() {
  const el = document.getElementById('formula-list');
  if (!el) return;
  if (!state.formulas) state.formulas = [];
  el.innerHTML = '';
  el.classList.toggle('has-formulas', state.formulas.length > 0);
  if (state.formulas.length === 0) {
    el.innerHTML = '<div style="font-size:10px;color:var(--text2);text-align:center;padding:6px 0;">제조법을 추가하세요</div>';
    return;
  }
  state.formulas.forEach((f, i) => {
    el.innerHTML += `<div style="display:flex;align-items:center;gap:4px;padding:3px 4px;border-bottom:1px solid var(--border);font-size:12px;">
      <span style="color:var(--accent);font-size:10px;"><pf-icon name=scroll></pf-icon></span>
      <span style="flex:1;color:var(--text);">${f.name}</span>
      <span style="font-size:10px;color:var(--text2);">Lv ${f.level}</span>
      <span class="spell-del" onclick="removeFormula(${i})" style="cursor:pointer;width:20px;text-align:center;">×</span>
    </div>`;
  });
}

function addSpell(rank) {
  const name = prompt(`${rank===0?'캔트립':'주문'} 이름:`);
  if (!name) return;
  const target = rank===0 ? state.spells.cantrip : state.spells.known;
  target.push({name, rank});
  renderSpells();
  save();
}

function addFocusSpell() {
  const name = prompt('집중 주문 이름:');
  if (!name) return;
  state.spells.focus.push({name});
  renderSpells();
  save();
}

// ── Spell slot pending for modal pick ──
let _spellSlotPending = null;

function getActionIcons(actions) {
  if (!actions) return '';
  const s = String(actions).trim();
  const G = c => '<span class="action-glyph">' + c + '</span>';
  // 정규 코드(1/2/3/reaction/free)
  const direct = {'1':'1','2':'2','3':'3','reaction':'R','free':'F'};
  if (direct[s]) return G(direct[s]);
  // 활동시간·특수 비용(전 표면 공용): passive/varies/분·시간 단위 — cs_modal COST_ICON 흡수(원칙#1)
  const MISC = {'passive':'—','varies':'✦','10min':'10분','1min':'1분','1h':'1시간','1day':'1일','8h':'8시간'};
  if (MISC[s] !== undefined) return MISC[s];
  // 한글 액션 텍스트: 반응 / 자유 행동 / N행동 / 1~3행동 / 1행동~2행동
  if (s.includes('반응')) return G('R');
  if (s.includes('자유')) return G('F');
  const digits = s.match(/[123]/g);
  if (digits && digits.length >= 2) return G(digits[0]) + '~' + G(digits[digits.length - 1]);
  if (digits && digits.length === 1) return G(digits[0]);
  return s; // 폴백: 원문
}

// 재주 카드 행동 비용 글리프 = featData.actionType(reaction/free/action) + actions(숫자). FVTT 재주 desc엔 [N행동] 마커가
//   없어(_buildFeatActionCard는 마커 의존) 재주 탭 카드에 비용이 안 뜨던 것 보완 — 액션 탭과 동일 정보(getActionIcons 재사용).
//   passive/미지정 = 글리프 없음. 반응·자유는 actions=null이라 actionType 우선 판정.
function _featActionGlyph(fd) {
  if (!fd) return '';
  let code = null;
  if (fd.actionType === 'reaction') code = 'reaction';
  else if (fd.actionType === 'free') code = 'free';
  else if (fd.actions != null && fd.actions !== '') code = String(fd.actions);
  if (!code) return '';
  const g = (typeof getActionIcons === 'function') ? getActionIcons(code) : '';
  return g ? `<span class="feat-cost-glyph" style="flex-shrink:0;display:inline-flex;align-items:center;margin-left:3px;" title="행동 비용">${g}</span>` : '';
}

// 특성/재주 이름 옆 행동 비용 글리프 — 데이터 파생(대원칙2, 하드코딩 금지).
//   ① 재주/특성 자체 actionType(reaction/free/N) 우선. ② 그게 passive/없음이면(FVTT는 반응부여 특성을
//   passive로 표기하고 반응은 별도 action 아이템으로 분리) 동일 슬러그 행동(PF2eAction)의 비용으로 파생.
//   → 방패 막기·반응 타격처럼 반응을 부여하는 클래스 특성도 이름 옆에 R 표시.
function featCostGlyph(fd, slug) {
  const g = _featActionGlyph(fd);
  if (g) return g;
  const s = slug || (fd && (fd.id || fd.slug)) || '';
  if (s && typeof PF2eAction !== 'undefined' && PF2eAction.getActionLegacy) {
    const a = PF2eAction.getActionLegacy(s);
    const cost = a && a.cost;
    if (cost && cost !== 'passive') {
      const gi = (typeof getActionIcons === 'function') ? getActionIcons(cost) : '';
      if (gi) return `<span class="feat-cost-glyph" style="flex-shrink:0;display:inline-flex;align-items:center;margin-left:3px;" title="행동 비용">${gi}</span>`;
    }
  }
  return '';
}

function switchSpellSubtab(tab) {
  // '신성 원천(font)'은 별도 콘텐츠 없이 클래스 콘텐츠를 공유(view-font 클래스로 캔트립/랭크 숨김, 신성 원천만)
  const classContent = document.getElementById('spell-content-class');
  if (classContent) classContent.classList.toggle('view-font', tab === 'font');
  ['class','font','focus','innate','ritual'].forEach(t => {
    const tabEl = document.getElementById('spell-subtab-'+t);
    if (tabEl) tabEl.classList.toggle('active', tab===t);
    const contentEl = document.getElementById('spell-content-'+t);   // font는 content div 없음
    if (contentEl) contentEl.style.display = (t===tab || (t==='class' && tab==='font')) ? '' : 'none';
  });
}


// ═══════════════════════════════════════════════
//  의식 (Rituals) — 주문 탭 「의식」. 슬롯·전통과 상관없이 누구나 배울 수 있다.
//   state.rituals = [슬러그…]. 한글 시전 시간·비용·판정은 data/derived/rituals.json.
// ═══════════════════════════════════════════════
let _ritualKo = null, _ritualKoLoading = null;
function _loadRitualKo() {
  if (_ritualKo) return Promise.resolve(_ritualKo);
  if (_ritualKoLoading) return _ritualKoLoading;
  _ritualKoLoading = fetch('data/derived/rituals.json?v=0.361').then(r => r.json()).then(j => {
    _ritualKo = {}; (j.rows || []).forEach(r => { _ritualKo[r.slug] = r; }); return _ritualKo;
  }).catch(() => { _ritualKo = {}; return _ritualKo; });
  return _ritualKoLoading;
}
function _allRituals() {
  return _allSpells().filter(sp => sp._doc && sp._doc.system && sp._doc.system.ritual)
    .sort((a, b) => (a.rank - b.rank) || String(a.name_ko).localeCompare(String(b.name_ko), 'ko'));
}
// 의식 한 개의 시전 시간·비용·판정(한글 표가 없으면 원문).
function _ritualInfo(sp) {
  const sy = (sp._doc && sp._doc.system) || {}, r = sy.ritual || {}, ko = (_ritualKo && _ritualKo[sp.id]) || null;
  return {
    cast: ko ? ko.cast : ((sy.time && sy.time.value) || ''),
    cost: ko ? ko.cost : ((sy.cost && sy.cost.value) || ''),
    primary: ko ? ko.primary : ((r.primary && r.primary.check) || ''),
    casters: (r.secondary && r.secondary.casters) || 0,
    secondary: ko ? ko.secondary : ((r.secondary && r.secondary.checks) || ''),
  };
}
function _ritualMetaHtml(sp) {
  const i = _ritualInfo(sp), out = [];
  if (i.cast) out.push(`<b>시전</b> ${i.cast}`);
  if (i.cost) out.push(`<b>비용</b> ${i.cost}`);
  if (i.primary) out.push(`<b>주 판정</b> ${i.primary}`);
  if (i.casters || i.secondary) out.push(`<b>보조 시전자</b> ${i.casters || 0}명${i.secondary ? ` · <b>보조 판정</b> ${i.secondary}` : ''}`);
  return out.join('<br>');
}
function renderRituals() {
  const el = document.getElementById('ritual-list');
  if (!el) return;
  if (!state.rituals) state.rituals = [];
  if (!state.rituals.length) { el.innerHTML = '<div class="ritual-empty">아는 의식이 없습니다. 「＋ 의식 추가」로 넣으세요.</div>'; return; }
  if (!_ritualKo) { _loadRitualKo().then(renderRituals); }
  el.innerHTML = state.rituals.map((slug, i) => {
    const sp = (typeof getSpell === 'function') ? getSpell(slug) : null;
    if (!sp) return `<div class="ritual-row"><div class="ritual-head"><span class="ritual-name">${slug}</span><span class="spell-del" onclick="event.stopPropagation();removeRitual(${i})" style="cursor:pointer;">×</span></div></div>`;
    return `<div class="ritual-row" onclick="toggleRitualDetail(${i}, this)">
      <div class="ritual-head">
        ${(typeof iconImg === 'function' && iconImg('spell', sp)) || ''}
        <span class="ritual-name">${sp.name_ko}</span>
        <span class="ritual-rank">랭크 ${sp.rank}</span>
        <span class="spell-del" onclick="event.stopPropagation();removeRitual(${i})" style="cursor:pointer;" title="지우기">×</span>
      </div>
      <div class="ritual-meta">${_ritualMetaHtml(sp)}</div>
    </div>`;
  }).join('');
}
function toggleRitualDetail(i, row) {
  const sib = row.nextElementSibling;
  if (sib && sib.classList.contains('ritual-detail')) { sib.remove(); return; }
  const sp = getSpell(state.rituals[i]); if (!sp) return;
  const d = document.createElement('div');
  d.className = 'ritual-detail';
  const tt = t => (typeof traitTag === 'function') ? traitTag(t) : `<span class="tag">${t}</span>`;
  d.innerHTML = `${(sp.traits || []).length ? '<div style="margin-bottom:6px;">' + sp.traits.map(tt).join('') + '</div>' : ''}${sp.desc || ''}`;
  row.after(d);
  if (typeof _rehydrateRefLinks === 'function') { try { _rehydrateRefLinks(d); } catch (e) {} }
}
function removeRitual(i) {
  if (!state.rituals) return;
  state.rituals.splice(i, 1);
  renderRituals(); save();
}
function addRitual(slug) {
  if (!state.rituals) state.rituals = [];
  if (slug && !state.rituals.includes(slug)) state.rituals.push(slug);
  renderRituals(); save();
}
function openRitualPicker() {
  _loadRitualKo().then(() => {
    const have = new Set(state.rituals || []);
    const list = _allRituals().filter(sp => !have.has(sp.id));
    if (typeof _openChoicePicker !== 'function') return;
    _openChoicePicker({
      title: '의식 추가',
      search: true,
      hint: '의식을 고르면 시전 시간·비용·판정과 설명이 표시됩니다.',
      options: list.map(sp => ({
        id: sp.id, name: sp.name_ko, nameEn: sp.name_en, tag: '랭크 ' + sp.rank,
        desc: () => `<div class="ritual-meta" style="margin-bottom:10px;">${_ritualMetaHtml(sp)}</div>${sp.desc || ''}`,
      })),
      onSelect: id => { closeModal(); addRitual(id); },
    });
  });
}

function updateSpellTemlBadges() {
  if (typeof syncAllProfRanks === 'function') syncAllProfRanks();
  // 헤더 TEML 배지(현재 주문시전 숙련 등급 강조, 클릭=등급 설정)
  const el = document.getElementById('prof-spatk');
  const rank = el ? parseInt(el.value || 0) : 0;
  const map = { 2: 't', 4: 'e', 6: 'm', 8: 'l' };
  const html = [['t', 2], ['e', 4], ['m', 6], ['l', 8]].map(([c, rv]) =>
    `<span class="teml ${c} ${map[rank] === c ? 'on' : ''}" onclick="setSpellProf(${rv})" style="cursor:pointer;">${c.toUpperCase()}</span>`
  ).join('');
  ['spell-teml', 'spell-teml-focus'].forEach(id => { const t = document.getElementById(id); if (t) t.innerHTML = html; });
}

// ── 보너스 주문 모달(예시 Pathbuilder): 랭크별 추가 주문 슬롯 ──
function openBonusSpellsModal() {
  if (!state.bonusSpellSlots) state.bonusSpellSlots = {};
  const maxRank = Math.min(10, Math.ceil((getLevel() || 1) / 2)) || 1;
  const clsName = state.selectedClass ? state.selectedClass.name : '';
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-title').textContent = `${clsName} 보너스 주문`.trim();
  const searchEl = document.getElementById('modal-search'); if (searchEl) searchEl.style.display = 'none';
  const fbar = document.getElementById('modal-filterbar'); if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm'); if (confirmBtn) confirmBtn.style.display = 'none';
  modalType = 'bonus-spells';
  let rows = '';
  for (let r = 0; r <= maxRank; r++) {
    const cur = state.bonusSpellSlots[r] || 0;
    const label = r === 0 ? '캔트립 (랭크 0)' : `${r}랭크 주문`;
    const opts = [0, 1, 2, 3, 4, 5].map(n => `<option value="${n}" ${n === cur ? 'selected' : ''}>+${n}</option>`).join('');
    rows += `<div class="bonus-spell-row"><div class="bonus-spell-label">${label}</div>${_chipSel(`<select class="bonus-spell-sel" onchange="_onBonusSpellChange(${r},this.value)">${opts}</select>`)}</div>`;
  }
  document.getElementById('modal-options').innerHTML = `<div class="bonus-spell-list">${rows}</div>`;
  const detail = document.getElementById('modal-detail'); if (detail) detail.innerHTML = '<div class="modal-detail-empty">랭크별로 추가 주문 슬롯 수를 정합니다(재주·아이템 등으로 얻은 보너스).</div>';
  const listEl = document.querySelector('#modal-overlay .modal-list'); if (listEl) listEl.style.display = '';
  const footer = document.querySelector('#modal-overlay .modal-footer'); if (footer) footer.innerHTML = '<button class="btn btn-cancel" onclick="closeModal()">닫기</button>';
}
function _onBonusSpellChange(r, val) {
  if (!state.bonusSpellSlots) state.bonusSpellSlots = {};
  const n = parseInt(val) || 0;
  if (n) state.bonusSpellSlots[r] = n; else delete state.bonusSpellSlots[r];
  if (typeof renderSpells === 'function') renderSpells();
  if (typeof save === 'function') save();
}

function setSpellProf(rank) {
  const el = document.getElementById('prof-spatk');
  if (!el) return;
  const cur = parseInt(el.value||0);
  // If clicking same rank, toggle down to previous; otherwise set to clicked rank
  el.value = String(cur === rank ? Math.max(0, rank - 2) : rank);
  recalcSpellStats();
  save();
  updateSpellTemlBadges();
}

function updateSpellBreakdown() {
  // 값은 recalcSpellStats 가 계산 코어의 시전 항목에서 채운다(능력치·숙련 한 곳에서만 계산)
  if (typeof recalcSpellStats === 'function') recalcSpellStats();
}

// 주문 시전 헌신을 둘째로 가진 시전자(시전 클래스 + 다른 클래스 헌신, 또는 헌신 둘): 그 헌신의 주문을 따로 적고 쓴다.
//   슬롯 수·캔트립 수·DC·명중은 계산 코어의 시전 항목에서, 고른 주문과 사용 표시는 state.extraCasters[헌신 클래스]에 둔다.
function _xcastData(name) {
  if (!state.extraCasters || typeof state.extraCasters !== 'object') state.extraCasters = {};
  const d = state.extraCasters[name] || (state.extraCasters[name] = {});
  if (!Array.isArray(d.cantrips)) d.cantrips = []; if (!d.slots || typeof d.slots !== 'object') d.slots = {}; if (!d.used || typeof d.used !== 'object') d.used = {};
  return d;
}
function _xcastEntry(name) { const S = (typeof _core === 'function') ? _core() : null; return S ? (S.casting.find(c => c.source === 'archetype' && c.name === name) || null) : null; }
function xcastPick(name, rank, idx) {
  const c = _xcastEntry(name); if (!c) return;
  if (!c.tradition) { alert('이 헌신의 주문 전통이 아직 정해지지 않았습니다. 성장 빌더에서 먼저 선택하세요.'); return; }
  _spellSlotPending = { type: rank === 0 ? 'cantrip' : 'known', rank, slotIndex: idx, xcast: name, tradition: c.tradition };
  openModal('spell', rank === 0 ? 'cantrip' : 'known');
}
function xcastSet(name, rank, idx, sp) {
  const d = _xcastData(name), rec = { id: sp.id || null, name: sp.name_ko || sp.name };
  if (rank === 0) d.cantrips[idx] = rec; else { (d.slots[rank] = d.slots[rank] || [])[idx] = rec; if (d.used[rank]) delete d.used[rank][idx]; }
  renderSpells(); save();
}
function xcastClear(name, rank, idx) {
  const d = _xcastData(name);
  if (rank === 0) d.cantrips[idx] = null; else { if (d.slots[rank]) d.slots[rank][idx] = null; if (d.used[rank]) delete d.used[rank][idx]; }
  renderSpells(); save();
}
function xcastToggle(name, rank, idx) {
  const d = _xcastData(name); const u = d.used[rank] || (d.used[rank] = {});
  if (u[idx]) delete u[idx]; else u[idx] = true;
  renderSpells(); save();
}
function xcastRestAll() { const all = state.extraCasters || {}; for (const k in all) if (all[k]) all[k].used = {}; }
function _renderExtraCasters(host, pr) {
  if (!host) return;
  let box = document.getElementById('spell-extra-casters');
  const S = (typeof _core === 'function') ? _core() : null;
  const list = S ? S.casting.filter(c => c.source === 'archetype' && c !== (pr && pr.entry)) : [];
  if (!list.length) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'spell-extra-casters'; }
  if (box.parentNode !== host || host.lastElementChild !== box) host.appendChild(box);
  const TR = { arcane: '비전', divine: '신성', occult: '오컬트', primal: '원시' }, AB = { str: '근력', dex: '민첩', con: '건강', int: '지능', wis: '지혜', cha: '매력' };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const q = t => String(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const lv = getLevel() || 1, cantripRank = Math.max(1, Math.ceil(lv / 2));
  box.innerHTML = list.map(c => {
    let nm = c.name; try { const d = PF2eClass.getClassLegacy(c.name); if (d && d.name) nm = d.name; } catch (e) {}
    const d = (state.extraCasters && state.extraCasters[c.name]) || {}, spont = c.type === 'spontaneous';
    const row = (rank, i, rec) => {
      const used = rank > 0 && !!(d.used && d.used[rank] && d.used[rank][i]);
      const cast = rank > 0 ? `<span class="spell-cast-label${used ? ' cast-used' : ''}"${rec || spont ? ` onclick="xcastToggle('${q(c.name)}',${rank},${i})" title="${used ? '슬롯 복원' : '시전 (소모)'}"` : ' style="opacity:0.35;"'}>시전</span>` : '';
      if (!rec) return `<div class="spell-slot-row${used ? ' slot-used' : ''}">${cast}<span class="spell-slot-name empty" onclick="xcastPick('${q(c.name)}',${rank},${i})">${rank === 0 ? '캔트립 선택' : (spont ? '레퍼토리 주문 선택' : '준비 안 됨')}</span></div>`;
      const sd = (typeof getSpell === 'function') ? (getSpell(rec.id) || getSpell(rec.name)) : null, label = (sd && sd.name_ko) || rec.name;
      const actions = (typeof getActionIcons === 'function') ? getActionIcons(sd && sd.actions) : '';
      const hi = (sd && !sd.is_cantrip && rank > (sd.rank || rank)) ? ` <span style="font-size:10px;color:var(--text2);">(${sd.rank}랭크에서 고양)</span>` : '';
      return `<div class="spell-slot-row${used ? ' slot-used' : ''}">${cast}<span class="spell-slot-name" onclick="toggleSpellInline(this,'${q((sd && sd.name_ko) || rec.name)}')">${iconImg('spell', sd || rec)}${esc(label)}${actions ? ' <span class="spell-actions-inline">' + actions + '</span>' : ''}${hi}</span><span class="spell-slot-del" onclick="xcastClear('${q(c.name)}',${rank},${i})" title="${rank === 0 ? '빼기' : (spont ? '빼기' : '준비 해제')}">×</span></div>`;
    };
    let body = '';
    if (c.cantrips > 0) {
      body += `<div class="spell-rank-header">캔트립 <span style="font-weight:400;font-size:11px;color:var(--text2);">${cantripRank}랭크로 시전 · 횟수 제한 없음</span></div>`;
      for (let i = 0; i < c.cantrips; i++) body += row(0, i, (d.cantrips || [])[i] || null);
    }
    Object.keys(c.slots || {}).map(Number).filter(r => c.slots[r] > 0).sort((a, b) => a - b).forEach(r => {
      const left = c.slots[r] - Object.keys((d.used && d.used[r]) || {}).filter(k => +k < c.slots[r]).length;
      body += `<div class="spell-rank-header">${r}랭크 주문 <span style="font-weight:400;font-size:11px;color:var(--text2);">남은 슬롯 ${left} / ${c.slots[r]}</span></div>`;
      for (let i = 0; i < c.slots[r]; i++) body += row(r, i, ((d.slots || {})[r] || [])[i] || null);
    });
    return `<div class="xcast"><div class="xcast-h">${esc(nm)} 헌신 <span class="xcast-sub">${esc(TR[c.tradition] || '전통 선택 필요')} · ${spont ? '즉흥' : '준비'} · ${esc(AB[c.ability] || '')}</span></div>
      <div class="xcast-b"><b>DC ${c.dc}</b> · 주문 명중 ${fmtBonus(c.atk)}</div>
      <div class="xcast-list">${body}</div>
      <div class="xcast-n">이 헌신의 주문은 위 목록과 따로 셉니다. ${spont ? '슬롯마다 레퍼토리 주문을 하나씩 적고, 쓴 슬롯은 「시전」을 눌러 표시합니다.' : '슬롯마다 준비한 주문을 적고, 시전하면 「시전」을 눌러 표시합니다.'} 휴식하면 표시가 지워집니다.</div></div>`;
  }).join('');
}

function pickSpellForSlot(type, rank, slotIndex) {
  _spellSlotPending = {type, rank, slotIndex};
  openModal('spell', type === 'cantrip' ? 'cantrip' : 'known');
}

function renderSpells() {
  const lv = getLevel() || 1;
  const maxRank = Math.min(10, Math.ceil(lv / 2)) || 1;
  const heightenedLevel = Math.max(1, Math.ceil(lv / 2)) || 1;

  // ── 선천적 주문 렌더링 (가장 먼저 — 다른 에러에 영향받지 않도록) ──
  try {
    const innateList = document.getElementById('spells-innate');
    const innateTab = document.getElementById('spell-subtab-innate');
    const innateArr = state.spells?.innate || [];
    if (innateTab) innateTab.style.display = innateArr.length > 0 ? '' : 'none';
    // 선천 주문의 DC·명중(따로 적히지 않으면 매력, 숙련 이상) — 계산 코어의 항목
    try {
      const host = document.getElementById('spell-content-innate'); let hd = document.getElementById('spell-innate-stat');
      const ci = (typeof castInnate === 'function') ? castInnate() : null;
      if (host && ci) { if (!hd) { hd = document.createElement('div'); hd.id = 'spell-innate-stat'; hd.className = 'xcast'; hd.style.margin = '8px 12px'; host.insertBefore(hd, document.getElementById('spells-innate')); } hd.innerHTML = `<div class="xcast-b"><b>DC ${ci.dc}</b> · 주문 명중 ${fmtBonus(ci.atk)} <span class="xcast-sub">매력 기준. 재주에 다른 능력치가 적혀 있으면 그쪽을 따릅니다.</span></div>`; }
      else if (hd) hd.remove();
    } catch (e) {}
    if (innateList) {
      innateList.innerHTML = '';
      if (!state.innateSpellsUsed) state.innateSpellsUsed = {};
      innateArr.forEach((s, i) => {
        const spellData = getSpell(s.name);
        const actions = getActionIcons(spellData?.actions);
        const isCantrip = s.type === 'cantrip';
        const rankLabel = isCantrip ? `[캔트립 ${s.rank || heightenedLevel}랭크]` : (s.rank ? `[${s.rank}랭크]` : '');
        const usesLabel = s.uses === '자유' ? '자유 시전' : s.uses || '';
        // 사용 횟수 체크 (자유 시전이 아닌 경우)
        const maxUses = s.uses === '자유' ? 0 : parseInt((s.uses||'').match(/\d+/)?.[0]) || 1;
        const used = state.innateSpellsUsed[i] || 0;
        let usesHtml = '';
        if (maxUses > 0) {
          let checks = '';
          for (let u = 0; u < maxUses; u++) {
            const isUsed = u >= (maxUses - used);
            checks += `<span class="spell-slot-fire${isUsed?' used':''}" onclick="toggleInnateUse(${i},${u},${maxUses})" style="cursor:pointer;font-size:14px;margin:0 1px;"><pf-icon name=flame></pf-icon></span>`;
          }
          usesHtml = `<span style="margin-left:6px;">${checks}</span>`;
        }
        const row = document.createElement('div');
        row.className = 'spell-slot-row';
        row.style.cssText = 'border-left:3px solid var(--accent);background:rgba(100,160,255,0.06);';
        const srcName = s._source ? s._source.split(' (')[0].trim() : '';
        row.innerHTML = `
          <span class="spell-slot-name" onclick="toggleSpellInline(this,'${(s.name||'').replace(/'/g,"\\'")}')">${iconImg('spell', s)}${s.name}${actions ? ' <span class="spell-actions-inline">'+actions+'</span>' : ''}</span>
          <span style="font-size:10px;color:var(--accent);margin-left:4px;">${rankLabel}</span>
          ${usesHtml}
          <span style="font-size:10px;color:var(--text2);margin-left:auto;">${s.tradition || ''} · ${usesLabel}</span>
          ${srcName ? `<span style="font-size:9px;color:var(--accent);margin-left:4px;">${srcName}</span>` : ''}`;
        innateList.appendChild(row);
      });
      if (innateArr.length === 0) {
        innateList.innerHTML = '<div style="padding:12px;text-align:center;color:var(--text2);font-size:12px;">선천적 주문이 없습니다.</div>';
      }
    }
  } catch(e) { console.warn('innate render error:', e); }

  // Update sub-tab label with class name + 비시전 클래스 숨김
  const subtabClass = document.getElementById('spell-subtab-class');
  const _castPr = (typeof castProfile === 'function') ? castProfile() : null;   // 클래스 시전 또는 주문 시전 헌신
  const hasCastingClass = !!_castPr;
  if (subtabClass) {
    subtabClass.textContent = _castPr ? _castPr.name : (state.selectedClass ? state.selectedClass.name : '주문');
    subtabClass.style.display = hasCastingClass ? '' : 'none';
  }
  const classContent = document.getElementById('spell-content-class');
  // 또 다른 주문 시전(시전자 클래스가 주문 시전 헌신을 더 가진 경우): 수치만 카드로 보여 준다
  try { _renderExtraCasters(classContent, _castPr); } catch (e) {}

  // 집중 주문 탭: 집중 주문이 없으면 숨김
  const focusTab = document.getElementById('spell-subtab-focus');
  const focusArr = state.spells?.focus || [];
  if (focusTab) focusTab.style.display = focusArr.length > 0 ? '' : 'none';

  // 현재 활성 탭이 숨겨지면 첫 번째 보이는 탭으로 전환
  const allSubtabs = ['class','font','focus','innate','ritual'];
  const activeTab = allSubtabs.find(t => document.getElementById('spell-subtab-'+t)?.classList.contains('active'));
  const activeHidden = activeTab && document.getElementById('spell-subtab-'+activeTab)?.style.display === 'none';
  if (activeHidden || (!hasCastingClass && activeTab === 'class')) {
    const firstVisible = allSubtabs.find(t => {
      const el = document.getElementById('spell-subtab-'+t);
      return el && el.style.display !== 'none';
    });
    if (firstVisible) switchSpellSubtab(firstVisible);
  }

  // Update TEML badges
  updateSpellTemlBadges();
  // Update breakdown
  updateSpellBreakdown();

  // ── "주문 배우기" / "주문 기억" 버튼 표시/숨김 ──
  // v0.299: "배우기" 폐지 — 모든 시전자를 "전통 전체 준비(클레릭식)"로 통합.
  //   즉흥(바드/소서러)도 슬롯에 전통 전체 풀에서 준비. 레퍼토리·시그니처·주문서 습득한도 개념 폐지.
  //   접근 불가 주문 필터(전통 게이트)는 memorize 모달에서 유지.
  const hasSpellTable = ((typeof CLASS_SPELL_TABLE !== 'undefined') && !!CLASS_SPELL_TABLE[state.selectedClass?.id]) || !!(_castPr && _castPr.source === 'archetype');
  const hasCasting = !!_castPr;
  const isPreparedCaster = hasCasting && hasSpellTable;   // 전 시전자 = 준비형 렌더
  const isPrepared = hasCasting;                          // 메모라이즈 버튼 게이트(전 시전자)
  const isSpontaneous = false;                            // 즉흥 전용 경로 폐지
  const memBtn = document.getElementById('btn-memorize-spells');
  if (memBtn) memBtn.style.display = isPrepared ? '' : 'none';
  // "주문 배우기" 단계 폐지(v0.298) — 주문서형(위저드/위치)도 전통 전체에서 준비(클레릭식) → 배우기 버튼 숨김.
  //   spontaneous(바드/소서러)는 아직 레퍼토리 방식이라 유지(후속 단계에서 전통 전체로 통합 예정).
  const showLearnBtn = isSpontaneous;
  const learnBtn = document.getElementById('btn-learn-spells');
  if (learnBtn) learnBtn.style.display = showLearnBtn ? '' : 'none';
  // 경고 배지: 배울 수 있는 주문이 남아있으면 표시
  const learnWarn = document.getElementById('learn-spells-warn');
  if (learnWarn && showLearnBtn) {
    learnWarn.style.display = _hasUnlearnedSpells() ? '' : 'none';
  }

  // ── Cantrips ──
  const cantripHeader = document.getElementById('cantrip-header');
  if (cantripHeader) cantripHeader.textContent = `캔트립 (강화 랭크 ${heightenedLevel})`;

  const cantripSlots = (state.cantripSlots || 5) + ((state.bonusSpellSlots && state.bonusSpellSlots[0]) || 0);
  const cantripEl = document.getElementById('spells-cantrip');
  if (cantripEl) {
    cantripEl.innerHTML = '';

    if (isPreparedCaster) {
      // ═══ PREPARED: 준비된 캔트립 표시 ═══
      const prep = state.preparedSpells?.cantrip || [];
      for (let i = 0; i < cantripSlots; i++) {
        const name = prep[i] || null;
        const row = document.createElement('div');
        row.className = 'spell-slot-row';
        if (name) {
          const spellData = getSpell(name);
          const disp = (typeof spellDisplay === 'function') ? spellDisplay(name) : name;
          const actions = getActionIcons(spellData?.actions);
          row.innerHTML = `
            <span class="spell-slot-name" onclick="toggleSpellInline(this,'${String(name).replace(/'/g,"\\'")}')">${iconImg('spell', spellData||{name})}${disp}${actions ? ' <span class="spell-actions-inline">'+actions+'</span>' : ''}</span>
            <span class="spell-slot-del" onclick="unprepareSlot(0,${i})" title="준비 해제">×</span>`;
        } else {
          row.innerHTML = `<span class="spell-slot-name empty" onclick="openPrepareSpellForSlot(0,${i})">준비 안 됨</span><span style="width:20px;"></span>`;
        }
        cantripEl.appendChild(row);
      }
    } else {
      // ═══ SPONTANEOUS / FALLBACK ═══
      const totalCantrips = Math.max(cantripSlots, (state.spells.cantrip||[]).length);
      for (let i = 0; i < totalCantrips; i++) {
        const spell = state.spells.cantrip[i] || null;
        const isAuto = spell?._auto;
        const row = document.createElement('div');
        row.className = 'spell-slot-row';
        if (isAuto) row.style.cssText = 'border-left:3px solid var(--accent);background:rgba(100,160,255,0.06);';
        if (spell) {
          const spellData = getSpell(spell.name);
          const actions = getActionIcons(spellData?.actions);
          const srcLabel = isAuto && spell._source ? `<span style="font-size:9px;color:var(--accent);margin-left:auto;">${spell._source}</span>` : '';
          row.innerHTML = `
            <span class="spell-slot-name" onclick="toggleSpellInline(this,'${spell.name.replace(/'/g,"\\'")}')">${iconImg('spell', spell)}${spell.name}${actions ? ' <span class="spell-actions-inline">'+actions+'</span>' : ''}</span>
            ${srcLabel}
            ${isAuto ? '<span style="width:20px;"></span>' : `<span class="spell-slot-del" onclick="removeSpellFromSlot('cantrip',${i})">×</span>`}`;
        } else if (i < cantripSlots) {
          row.innerHTML = `
            <span class="spell-slot-name empty" onclick="pickSpellForSlot('cantrip',0,${i})">선택 안 됨</span>
            <span class="spell-slot-dur"></span><span class="spell-slot-range"></span><span style="width:20px;"></span>`;
        }
        if (spell || i < cantripSlots) cantripEl.appendChild(row);
      }
    }
  }

  // ── Focus spells ──
  // 집중 캔트립과 집중 주문 분리 렌더링 (주문 카탈로그의 is_cantrip 기반)
  const focusCantrips = (state.spells.focus || []).filter(s => {
    if (!s) return false;
    const spData = getSpell(s.name);
    return spData ? spData.is_cantrip : (s.name || '').includes('캔트립');
  });
  const focusRegular = (state.spells.focus || []).filter(s => s && !focusCantrips.includes(s));
  renderSpellSlotList('spells-focus-cantrips', focusCantrips, 'focus', heightenedLevel);
  renderSpellSlotList('spells-focus', focusRegular, 'focus', heightenedLevel);

  // 집중 포인트 자동 계산: min(집중 주문 수, 3)
  const totalFocusSpells = (state.spells.focus || []).length;
  // 계산 코어: 캔트립이 아닌 집중 주문 수 + 재주·특성이 늘려 주는 몫, 최대 3
  const _fS = (typeof PFBridge !== 'undefined' && PFBridge.current) ? PFBridge.current() : null;
  const _fCore = (_fS && _fS.focus && typeof _fS.focus.max === 'number') ? _fS.focus.max : null;
  const fpMax = _fCore != null ? _fCore : Math.min(3, Math.max(1, totalFocusSpells));
  const fpMaxEl = document.getElementById('fp-max');
  const fpCurEl = document.getElementById('fp-cur');
  if (fpMaxEl && (_fCore != null ? _fCore > 0 : totalFocusSpells > 0)) {
    const oldMax = parseInt(fpMaxEl.value || 0);
    fpMaxEl.value = fpMax;
    // 최대치가 늘어나면 현재도 따라 늘림
    if (fpCurEl && (parseInt(fpCurEl.value || 0) === oldMax || oldMax === 0)) {
      fpCurEl.value = fpMax;
    }
  } else if (fpMaxEl && (_fCore != null ? _fCore === 0 : totalFocusSpells === 0)) {
    fpMaxEl.value = 0;
    if (fpCurEl) fpCurEl.value = 0;
  }
  if (typeof renderFpChecks === 'function') renderFpChecks();

  // ── Divine Font (Cleric) ──
  const dfSection = document.getElementById('spell-divine-font-section');
  const dfBody = document.getElementById('divine-font-body');
  const fontTab = document.getElementById('spell-subtab-font');
  const hasFont = !!(state.divineFont && state.selectedClass?.deity_skill && !(state._invalidChoices && state._invalidChoices.divineFont));
  if (fontTab) fontTab.style.display = hasFont ? '' : 'none';   // 신성 원천 서브탭은 원천 있을 때만
  const spellTabs = document.querySelector('#panel-spells .spell-subtabs');
  if (spellTabs) spellTabs.classList.toggle('ritual-only', allSubtabs.every(t =>
    t === 'ritual' || document.getElementById('spell-subtab-'+t)?.style.display === 'none'));
  if (dfSection && dfBody) {
    // 신격과 불일치(선행조건 불일치)면 신성 원천 효과 보류 → 주문 탭 섹션 숨김(B안)
    if (hasFont) {
      dfSection.style.display = '';
      const isHeal = state.divineFont === 'heal';
      const dfSlug = isHeal ? 'heal' : 'harm';   // 정본 slug (name_ko '해악' 드리프트 무관)
      const totalSlots = getDivineFontSlots();
      const used = Math.min(state.divineFontUsed || 0, totalSlots);
      document.getElementById('divine-font-label').textContent = isHeal ? 'Divine Font — Heal' : 'Divine Font — Harm';
      // 신성 원천 주문은 일반 주문과 동일한 행 형식으로 표시 (범주만 다를 뿐). 슬롯은 영웅점수식 pip.
      const dfSpell = getSpell(dfSlug);
      const spellName = (dfSpell?.name_ko || (isHeal ? '치유' : '해악')) + (dfSpell?.name_en ? ` (${dfSpell.name_en})` : '');
      const dfActions = getActionIcons(dfSpell?.actions);
      const dfRange = (dfSpell && dfSpell.range) ? dfSpell.range : '가변';
      // 예시(Pathbuilder)식: 슬롯마다 「시전 | 주문명 | 사거리」 행 N개(1행+pip → 슬롯별 Cast 행).
      let rows = '';
      for (let i = 0; i < totalSlots; i++) {
        const isUsed = i >= (totalSlots - used);
        rows += `<div class="spell-slot-row${isUsed ? ' slot-used' : ''}">
          <span class="spell-cast-label${isUsed ? ' cast-used' : ''}" onclick="toggleDivineFontSlot(${i})" title="${isUsed ? '슬롯 복원' : '시전(슬롯 사용)'}">시전</span>
          <span class="spell-slot-name" onclick="toggleSpellInline(this,'${dfSlug}')">${iconImg('spell', dfSpell || {name:spellName})}${spellName}${dfActions ? ' <span class="spell-actions-inline">'+dfActions+'</span>' : ''}</span>
          <span class="spell-slot-range">${dfRange}</span>
        </div>`;
      }
      dfBody.innerHTML = `<div class="spell-slot-col-header"><span class="spell-cast-label" style="visibility:hidden;">시전</span><span style="flex:1;">주문</span><span style="width:70px;text-align:center;">사거리</span></div>${rows}`;
    } else {
      dfSection.style.display = 'none';
    }
  }

  // ── Known spells grouped by rank ──
  const ranksContainer = document.getElementById('spell-ranks-container');
  if (!ranksContainer) return;
  ranksContainer.innerHTML = '';

  for (let r = 1; r <= maxRank; r++) {
    const slotMax = parseInt(state.spellSlots?.[r] || 0) + ((state.bonusSpellSlots && state.bonusSpellSlots[r]) || 0);
    // 이 랭크의 모든 known 주문 (auto + growth + 재주 부여 등)
    const allAtRank = state.spells.known.filter(s => s.rank === r);

    // spontaneous: 주문이나 슬롯이 하나도 없으면 섹션 스킵
    if (isSpontaneous && allAtRank.length === 0 && slotMax === 0) continue;
    // prepared: 슬롯 없으면 스킵
    if (isPreparedCaster && slotMax === 0) continue;

    const section = document.createElement('div');
    section.className = 'spell-rank-section';

    // ── Rank header ──
    const header = document.createElement('div');
    header.className = 'spell-rank-header';
    if (isSpontaneous || isPreparedCaster) {
      header.textContent = `${r}랭크 주문`;
    } else {
      header.innerHTML = `주문 랭크 ${r}
        <span style="float:right;font-size:11px;color:var(--text2);">
          슬롯: <input class="inline-edit" type="number" value="${slotMax}" min="0" max="10"
            style="width:28px;font-size:11px;" oninput="state.spellSlots=state.spellSlots||{};state.spellSlots[${r}]=parseInt(this.value);renderSpells();save()">
        </span>`;
    }
    section.appendChild(header);

    // ── Fire icons for slot usage (prepared caster는 개별 주문에 🔥 표시) ──
    if (slotMax > 0 && !isPreparedCaster) {
      const firesDiv = document.createElement('div');
      firesDiv.className = 'spell-slots-used';
      firesDiv.style.justifyContent = 'center';   // 예시식: 랭크 헤더 아래 중앙 슬롯 pip
      firesDiv.innerHTML = '';
      const usedCount = getSpellSlotUsedCount(r, slotMax);
      for (let c = 0; c < slotMax; c++) {
        const isUsed = c >= (slotMax - usedCount);
        const fire = document.createElement('span');
        fire.className = 'spell-slot-fire' + (isUsed ? ' used' : '');
        fire.textContent = '\uD83D\uDD25';
        fire.style.cursor = 'pointer';
        fire.onclick = (function(rank, idx, total) {
          return function() { toggleSpellSlotStar(rank, idx, total); };
        })(r, c, slotMax);
        firesDiv.appendChild(fire);
      }
      section.appendChild(firesDiv);
    }

    if (isSpontaneous) {
      // ═══ SPONTANEOUS: 레퍼토리 나열 방식 ═══

      // 시그니처 주문 고양: 낮은 랭크의 시그니처 주문을 이 랭크에도 표시
      const sigHeightened = [];
      const sigs = state.signatureSpells || {};
      for (let sr = 1; sr < r; sr++) {
        const sigName = sigs[sr];
        if (!sigName) continue;
        // 이미 이 랭크에 같은 주문을 배운 게 없을 때만 (slug 비교)
        if (!allAtRank.some(s => spellSame(s, sigName))) {
          sigHeightened.push({id: sigName, name: spellDisplay(sigName), originalRank: sr});
        }
      }

      if (allAtRank.length === 0 && sigHeightened.length === 0) {
        const emptyRow = document.createElement('div');
        emptyRow.className = 'spell-slot-row';
        emptyRow.style.opacity = '0.5';
        emptyRow.innerHTML = '<span class="spell-slot-name" style="color:var(--text2);font-size:12px;">빌더에서 주문을 선택하세요</span>';
        section.appendChild(emptyRow);
      }

      // 정식으로 배운 주문
      allAtRank.forEach(spell => {
        const spellData = getSpell(spell.name);
        const actions = getActionIcons(spellData?.actions);
        const isAuto = spell._auto;
        const isSig = sigs[r] ? spellSame(sigs[r], spell) : false;
        const row = document.createElement('div');
        row.className = 'spell-slot-row';
        if (isAuto) row.style.cssText = 'border-left:3px solid var(--accent);background:rgba(100,160,255,0.06);';

        let badges = '';
        if (isSig) badges += '<span style="font-size:9px;color:var(--accent);margin-right:4px;">시그니처</span>';
        if (isAuto) {
          const srcName = spell._source ? spell._source.split(' (')[0].trim() : '클래스 부여';
          badges += `<span style="font-size:9px;color:var(--accent);margin-left:auto;">${srcName}</span>`;
        }
        // _sourceFeat는 이제 slug — 표시는 _source(부여 재주명) 또는 getFeat로 재해소
        const _sfName = spell._source || (typeof getFeat === 'function' && getFeat(spell._sourceFeat)?.name_ko) || spell._sourceFeat || '';
        const srcFeat = spell._sourceFeat ? `<span style="font-size:9px;color:var(--accent);margin-left:auto;">${String(_sfName).split(' (')[0]}</span>` : '';

        row.innerHTML = `
          <span class="spell-slot-name" onclick="toggleSpellInline(this,'${(spell.name||'').replace(/'/g,"\\'")}')">${iconImg('spell', spell)}${spell.name}${actions ? ' <span class="spell-actions-inline">'+actions+'</span>' : ''}</span>
          ${badges}${srcFeat}`;
        section.appendChild(row);
      });

      // 시그니처 고양 주문 (낮은 랭크에서 올라온 것)
      sigHeightened.forEach(sig => {
        const spellData = getSpell(sig.name);
        const actions = getActionIcons(spellData?.actions);
        const row = document.createElement('div');
        row.className = 'spell-slot-row';
        row.style.cssText = 'border-left:3px solid var(--accent);background:rgba(212,175,55,0.08);';
        row.innerHTML = `
          <span class="spell-slot-name" onclick="toggleSpellInline(this,'${(sig.name||'').replace(/'/g,"\\'")}')">${iconImg('spell', sig)}${sig.name}${actions ? ' <span class="spell-actions-inline">'+actions+'</span>' : ''}</span>
          <span style="font-size:9px;color:var(--accent);margin-left:auto;">${sig.originalRank}랭크에서 고양</span>`;
        section.appendChild(row);
      });
    } else if (isPreparedCaster) {
      // ═══ PREPARED CASTER: 준비된 주문 + 🔥 시전 토글 ═══
      const prep = state.preparedSpells?.[r] || [];
      const colHeaderP = document.createElement('div');
      colHeaderP.className = 'spell-slot-col-header';
      colHeaderP.innerHTML = `<span style="width:40px;text-align:center;">시전</span><span style="flex:1;">주문</span><span style="width:70px;text-align:center;">지속</span><span style="width:70px;text-align:center;">사거리</span><span style="width:20px;"></span>`;
      section.appendChild(colHeaderP);
      for (let i = 0; i < slotMax; i++) {
        const name = prep[i] || null;
        const isCast = !!(state.spellSlotsUsed?.[r]?.[i]);
        const row = document.createElement('div');
        row.className = 'spell-slot-row' + (isCast ? ' slot-used' : '');
        if (name) {
          const spellData = getSpell(name);
          const actions = getActionIcons(spellData?.actions);
          const dur = (spellData && spellData.duration) ? spellData.duration : '—';
          const rng = (spellData && spellData.range) ? spellData.range : '—';
          row.innerHTML = `
            <span class="spell-cast-label${isCast?' cast-used':''}" onclick="togglePreparedCast(${r},${i})" title="${isCast?'슬롯 복원':'시전 (소모)'}">시전</span>
            <span class="spell-slot-name" onclick="toggleSpellInline(this,'${String(name).replace(/'/g,"\\'")}')">${iconImg('spell', spellData||{name})}${(typeof spellDisplay==='function')?spellDisplay(name):name}${actions ? ' <span class="spell-actions-inline">'+actions+'</span>' : ''}</span>
            <span class="spell-slot-dur">${dur}</span>
            <span class="spell-slot-range">${rng}</span>
            <span class="spell-slot-del" onclick="unprepareSlot(${r},${i})" title="준비 해제">×</span>`;
        } else {
          row.innerHTML = `
            <span class="spell-cast-label" style="opacity:0.35;">시전</span>
            <span class="spell-slot-name empty" onclick="openPrepareSpellForSlot(${r},${i})">준비 안 됨</span>
            <span class="spell-slot-dur"></span>
            <span class="spell-slot-range"></span>
            <span style="width:20px;"></span>`;
        }
        section.appendChild(row);
      }
    } else {
      // ═══ LEGACY FALLBACK: 기존 슬롯 방식 ═══
      const spellsAtRank = allAtRank.filter(s => !s._auto);
      const autoAtRank = allAtRank.filter(s => s._auto);

      // Column headers
      const colHeader = document.createElement('div');
      colHeader.className = 'spell-slot-col-header';
      colHeader.innerHTML = `
        <span style="width:40px;text-align:center;">시전</span>
        <span style="flex:1;">주문</span>
        <span style="width:70px;text-align:center;">지속</span>
        <span style="width:70px;text-align:center;">사거리</span>
        <span style="width:20px;"></span>`;
      section.appendChild(colHeader);

      const totalSlots = Math.max(slotMax, spellsAtRank.length);
      for (let i = 0; i < totalSlots; i++) {
        const spell = spellsAtRank[i] || null;
        const row = document.createElement('div');
        const isCast = !!(state.spellSlotsUsed?.[r]?.[i]);
        row.className = 'spell-slot-row' + (isCast ? ' slot-used' : '');
        if (spell) {
          const globalIdx = state.spells.known.indexOf(spell);
          const spellData = getSpell(spell.name);
          const actions = getActionIcons(spellData?.actions);
          row.innerHTML = `
            <span class="spell-cast-label${isCast?' cast-used':''}" onclick="toggleSpellCast(${r},${i})">Cast</span>
            <span class="spell-slot-name" onclick="toggleSpellInline(this,'${spell.name.replace(/'/g,"\\'")}')">${iconImg('spell', spell)}${spell.name}${actions ? ' <span class="spell-actions-inline">'+actions+'</span>' : ''}</span>
            <span class="spell-slot-dur">\u2014</span>
            <span class="spell-slot-range">\u2014</span>
            <span class="spell-slot-del" onclick="removeSpell('known',${globalIdx})">×</span>`;
        } else {
          row.innerHTML = `
            <span class="spell-cast-label">Cast</span>
            <span class="spell-slot-name empty" onclick="pickSpellForSlot('known',${r},${i})">선택 안 됨</span>
            <span class="spell-slot-dur"></span>
            <span class="spell-slot-range"></span>
            <span style="width:20px;"></span>`;
        }
        section.appendChild(row);
      }
      // _auto 주문
      autoAtRank.forEach(spell => {
        const spellData = getSpell(spell.name);
        const actions = getActionIcons(spellData?.actions);
        const row = document.createElement('div');
        row.className = 'spell-slot-row';
        row.style.cssText = 'border-left:3px solid var(--accent);background:rgba(100,160,255,0.06);';
        const srcName = spell._source ? spell._source.split(' (')[0].trim() : '';
        row.innerHTML = `
          <span class="spell-slot-name" onclick="toggleSpellInline(this,'${(spell.name||'').replace(/'/g,"\\'")}')">${iconImg('spell', spell)}${spell.name}${actions ? ' <span class="spell-actions-inline">'+actions+'</span>' : ''}</span>
          <span style="font-size:9px;color:var(--accent);margin-left:auto;">${srcName || '클래스 부여'}</span>`;
        section.appendChild(row);
      });
    }

    ranksContainer.appendChild(section);
  }

}

function toggleSpellCast(rank, slotIdx) {
  state.spellSlotsUsed = state.spellSlotsUsed || {};
  state.spellSlotsUsed[rank] = state.spellSlotsUsed[rank] || {};
  state.spellSlotsUsed[rank][slotIdx] = !state.spellSlotsUsed[rank][slotIdx];
  renderSpells();
  save();
}

// Star-rating style for spell slot fires
function getSpellSlotUsedCount(rank, max) {
  if (!state.spellSlotsUsed?.[rank]) return 0;
  let count = 0;
  for (let i = 0; i < max; i++) { if (state.spellSlotsUsed[rank][i]) count++; else break; }
  return count;
}
function toggleSpellSlotStar(rank, idx, total) {
  state.spellSlotsUsed = state.spellSlotsUsed || {};
  state.spellSlotsUsed[rank] = state.spellSlotsUsed[rank] || {};
  const curUsed = getSpellSlotUsedCount(rank, 20);
  const remaining = total - curUsed;
  let newUsed;
  if (idx < remaining) { newUsed = total - idx; }       // click bright: use down to here
  else { newUsed = total - idx - 1; }                    // click dim: restore up to here
  newUsed = Math.max(0, Math.min(newUsed, total));
  // Set progressive flags
  for (let i = 0; i < 20; i++) state.spellSlotsUsed[rank][i] = i < newUsed;
  renderSpells();
  save();
}

function toggleInnateUse(idx, clickedSlot, max) {
  if (!state.innateSpellsUsed) state.innateSpellsUsed = {};
  const cur = state.innateSpellsUsed[idx] || 0;
  const remaining = max - cur;
  // 밝은 🔥 클릭: 소모 (남은 수 줄임), 어두운 🔥 클릭: 복원
  let newUsed;
  if (clickedSlot < remaining) { newUsed = max - clickedSlot; }
  else { newUsed = max - clickedSlot - 1; }
  state.innateSpellsUsed[idx] = Math.max(0, Math.min(newUsed, max));
  renderSpells();
  save();
}

function removeSpellFromSlot(type, index) {
  if (type === 'cantrip') {
    state.spells.cantrip.splice(index, 1);
  }
  renderSpells();
  save();
}

function renderSpellSlotList(elId, arr, type, heightenedLevel) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.innerHTML = '';
  arr.forEach((s, i) => {
    const isAuto = s?._auto;
    const spellData = getSpell(s.name);
    const actions = getActionIcons(spellData?.actions);
    // 우측 랭크 라벨(참조 양식: "Cantrip 1" / "Focus 1") — 캔트립/집중 + 유효 랭크.
    let rightLabel = '';
    if (type === 'focus') {
      const isCantrip = spellData ? spellData.is_cantrip : false;
      const baseRank = spellData?.rank || 1;
      const effectiveRank = isCantrip ? (heightenedLevel || 1) : Math.max(baseRank, heightenedLevel || baseRank);
      rightLabel = `<span style="margin-left:auto;font-size:12px;color:var(--accent);font-weight:600;white-space:nowrap;">${isCantrip ? '캔트립' : '집중'} ${effectiveRank}</span>`;
    }
    const row = document.createElement('div');
    row.className = 'spell-slot-row';
    if (isAuto) row.style.cssText = 'border-left:3px solid var(--accent);background:rgba(100,160,255,0.06);';
    row.innerHTML = `
      <span class="spell-slot-name" onclick="toggleSpellInline(this,'${s.name.replace(/'/g,"\\'")}')">${iconImg('spell', spellData || s)}${s.name}${actions ? ' <span class="spell-actions-inline">'+actions+'</span>' : ''}</span>
      ${rightLabel}
      ${isAuto ? '' : `<span class="spell-slot-del" onclick="removeSpell('${type}',${i})" style="margin-left:10px;">×</span>`}`;
    el.appendChild(row);
  });
}

function renderSpellSlotChecks(parentEl, rank) {
  renderSpells();
}

function togglePreparedCast(rank, slotIdx) {
  state.spellSlotsUsed = state.spellSlotsUsed || {};
  state.spellSlotsUsed[rank] = state.spellSlotsUsed[rank] || {};
  state.spellSlotsUsed[rank][slotIdx] = !state.spellSlotsUsed[rank][slotIdx];
  renderSpells();
  save();
}

function removeSpell(type, i) {
  state.spells[type].splice(i,1);
  renderSpells();
  save();
}

function addFeat(type) {
  const name = prompt('재주/능력 이름:');
  if (!name) return;
  // DB에서 영문명 매칭
  let fullName = name;
  let _fd = null;
  if (!name.includes('(')) {
    _fd = getFeat(name.trim());
    if (_fd?.name_en) fullName = `${_fd.name_ko} (${_fd.name_en})`;
  } else {
    _fd = getFeat(name) || getFeat(name.split(' (')[0].trim());
  }
  state.feats[type].push({id: _fd?.id || null, name: fullName, level:getLevel()});
  // 선택이 필요한 재주면 선택 모달 열기
  if (typeof checkFeatChoice === 'function' && checkFeatChoice(fullName, type, state.feats[type].length - 1)) {
    recalcAll();
    renderFeats();
    save();
    return;
  }
  recalcAll();
  renderFeats();
  save();
}

function renderFeats() {
  // 빌드에서만 선택한다. 목록을 열거나, 열린 채로 빌드가 바뀔 때에만 그린다.
  if (!document.getElementById('panel-feats')?.classList.contains('active')) return;
  const text = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // 유산 표시 — 아코디언
  const herDisplay = document.getElementById('heritage-display');
  if (herDisplay) {
    if (state.selectedHeritage) {
      const h = state.selectedHeritage;
      const div = document.createElement('div');
      div.className = 'feat-entry';
      div.style.cursor = 'pointer';
      const desc = h.summary || h.desc || '';
      const hAncestry = h.ancestry === '*' ? '다목적 유산' : h.ancestry || '';
      div.innerHTML = `
        <div class="feat-card-header" style="display:flex;align-items:center;gap:4px;width:100%;margin-bottom:2px;">
          <span style="flex:1;color:var(--text);font-size:12px;display:inline-flex;align-items:center;">${iconImg('heritage', h)}${h.name_ko} (${h.name_en||''})</span>
        </div>
        <div class="feat-src"><span class="tag-meta">유산</span> <span class="tag-meta">${hAncestry}</span></div>
        <div class="feat-detail">
          <div style="line-height:1.6;">${typeof formatDescActions==='function'?formatDescActions(desc,h):desc}</div>
        </div>`;
      div.addEventListener('click', () => _toggleFeatAccordion(div));
      herDisplay.innerHTML = '';
      herDisplay.appendChild(div);
    } else {
      herDisplay.innerHTML = '';  // 유산 미선택 → 빈 상태(단락 숨김)
    }
  }

  // ── 서브클래스 단락: 선택한 서브클래스 '하나'만 카드로. 레이블 = 서브클래스 종류명(교리/본능/뮤즈 등). ──
  //   ⚠ 서브클래스가 부여하는 재주(_subclass)는 '서브클래스'가 아님 → 클래스 특성에 남김. 여기엔 선택한 서브클래스만.
  const subEl = document.getElementById('feats-subclass');
  const subTitleEl = document.getElementById('feats-subclass-title');
  const _selSub = state.selectedSubclass;
  const _subIsThisClass = !!(_selSub && _selSub.class_id === state.selectedClass?.id);
  // 서브클래스 선택 슬롯(kind=subclass, 예: 혈통/뮤즈/교의) slug 집합 — 클래스 특성 목록에서 스킵(위 「서브클래스」 단락이 대체). 이름 아닌 slug/kind로 식별.
  const _subSelSlugs = new Set(((_subIsThisClass && typeof CLASS_FEATURE_NAMES !== 'undefined' && CLASS_FEATURE_NAMES[state.selectedClass?.id]) || []).filter(c => c.kind === 'subclass').map(c => c.slug || c.id));
  if (subEl) {
    subEl.innerHTML = '';
    if (subTitleEl) subTitleEl.textContent = (_subIsThisClass && _selSub.subclass_type) ? _selSub.subclass_type : '서브클래스';
    if (_subIsThisClass) {
      const sdiv = document.createElement('div');
      sdiv.className = 'feat-entry';
      sdiv.style.cursor = 'pointer';
      const sdesc = (typeof resolveDescRefs === 'function') ? resolveDescRefs(_selSub.desc || '') : (_selSub.desc || '');
      sdiv.innerHTML = `
        <div class="feat-card-header" style="display:flex;align-items:center;gap:4px;width:100%;margin-bottom:2px;">
          <span style="color:var(--text);font-size:12px;display:inline-flex;align-items:center;">${typeof iconImg==='function'?iconImg('feat',_selSub):''}${_selSub.name_ko} <span style="color:var(--text2);font-size:10px;margin-left:4px;">${_selSub.name_en||''}</span></span>
        </div>
        <div class="feat-src"><span class="tag-meta">${_selSub.subclass_type||'서브클래스'}</span></div>
        <div class="feat-detail"><div style="line-height:1.6;">${sdesc}</div></div>`;
      sdiv.addEventListener('click', () => _toggleFeatAccordion(sdiv));
      subEl.appendChild(sdiv);
    }
  }

  const types = ['special','ancestry','class','general','skill','archetype','other'];
  const labels = {'special':'클래스 특성','ancestry':'혈통','class':'클래스','general':'일반','skill':'기술','archetype':'원형','other':'기타'};
  types.forEach(t => {
    const el = document.getElementById('feats-'+t);
    if (!el) return;
    el.innerHTML = '';
    (state.feats[t] || []).filter(Boolean).forEach(f => {
      // 서브클래스 선택 슬롯(혈통/뮤즈/교의 등 kind=subclass)은 위 「서브클래스」 단락이 대체 → 클래스 특성에서 스킵. slug로 식별(이름 매칭 폐지).
      if (t === 'special' && _subIsThisClass && _subSelSlugs.has(featSlug(f))) return;
      const isAuto = f._auto;
      const div = document.createElement('div');
      div.className = 'feat-entry';
      div.style.cursor = 'pointer';
      const srcLabel = isAuto ? `Lv ${f.level||1} — 클래스 특성` : `Lv ${f.level||1}`;
      // DB에서 설명 가져오기 — slug 기반(featSlug). 이름 lookup 폐지.
      let featData = getFeat(featSlug(f));
      // 클래스 특성 desc 보충 = CLASS_FEATURE_NAMES / 서브클래스 features[] 중 같은 slug 항목(이름 아님).
      let classFeatureDesc = '';
      if (t === 'special' && typeof CLASS_FEATURE_NAMES !== 'undefined') {
        const clsId = state.selectedClass?.id;
        const allCF = [...(clsId && CLASS_FEATURE_NAMES[clsId] || []),
                       ...(state.selectedSubclass?.features || [])];
        const _fs = featSlug(f);
        const cfMatch = _fs && allCF.find(c => (c.slug || c.id) === _fs);
        if (cfMatch?.desc) classFeatureDesc = cfMatch.desc;
      }
      const desc = featData?.desc || featData?.summary || classFeatureDesc || '';
      // 아코디언 내 메타 + 특성 뱃지
      const catLabels = {ancestry:'혈통',class:'클래스',general:'일반',skill:'기술',archetype:'원형',special:'클래스 특성',other:'기타'};
      const fTraits = (featData?.traits||[]).map(t2 => typeof traitTag==='function' ? traitTag(t2) : `<span class="tag">${t2}</span>`).join(' ');
      const fMeta = `<span class="tag-meta">${featData?.feat_level||f.level||1}레벨</span> <span class="tag-meta">${catLabels[featData?.category]||catLabels[t]||t}</span>`;
      const choiceBadge = f.choice && typeof _getChoiceDisplayName === 'function' ? _getChoiceDisplayName(f) : '';
      const hasChoiceIssue = typeof _hasFeatChoiceIssue === 'function' && _hasFeatChoiceIssue(f);
      const hasPrereqIssue = typeof _hasFeatPrereqIssue === 'function' && _hasFeatPrereqIssue(f);
      const hasLoreOverflow = typeof loreSlotFullForFeat === 'function' && loreSlotFullForFeat(f);
      // 선행 문구는 설명(desc)에서 관리 — 영어 원문 미표시. 기계 conds 미충족 시 경고만.
      let fPrereq = '';
      if (hasPrereqIssue) {
        fPrereq = `<div style="margin-top:4px;background:#ff980020;border:1px solid #ff9800;border-radius:4px;padding:4px 8px;color:#ff9800;font-size:11px;font-weight:600;"><pf-icon name=alert></pf-icon> 선행 조건이 충족되지 않았습니다</div>`;
      }
      const redDot = hasChoiceIssue ? '<span style="font-size:11px;color:#f44336;flex-shrink:0;line-height:1;" title="선택 필요"><pf-icon name=alert></pf-icon></span>'
        : hasPrereqIssue ? '<span style="font-size:11px;color:#ff9800;flex-shrink:0;line-height:1;" title="선행 조건 미충족"><pf-icon name=alert></pf-icon></span>'
        : hasLoreOverflow ? '<span style="font-size:11px;color:#ff9800;flex-shrink:0;line-height:1;" title="지식 슬롯 가득 참 — 다른 지식 제거 시 자동 적용"><pf-icon name=alert></pf-icon></span>' : '';
      // 서브클래스 선택 특성(방법론·교의·기질 등): 선택한 서브클래스만 박스로 표시(모든 옵션 나열 방지)
      const _sub = state.selectedSubclass;
      const _isSubChoice = t === 'special' && _sub && _sub.class_id === state.selectedClass?.id
        && _subSelSlugs.has(featSlug(f));
      // 서브클래스 선택 특성 desc는 인트로만 남기고 옵션 목록(<ul>)은 선택 박스로 대체
      const _descShown = _isSubChoice ? String(desc).split(/<ul/i)[0].split(/<hr/i)[0] : desc;
      const subBox = _isSubChoice ? `<div style="margin-top:8px;padding:8px 10px;background:var(--bg3);border-radius:6px;border-left:3px solid var(--accent);">
          <div style="font-weight:600;font-size:12px;margin-bottom:3px;display:inline-flex;align-items:center;gap:4px;">${typeof iconImg==='function'?iconImg('feat',_sub):''}${_sub.name_ko} <span style="color:var(--text2);font-weight:400;font-size:10px;">${_sub.name_en||''}</span></div>
          <div style="font-size:11px;line-height:1.6;color:var(--text2);">${typeof resolveDescRefs==='function'?resolveDescRefs(_sub.desc||''):(_sub.desc||'')}</div>
        </div>` : '';
      // 클래스 선택 특성(신성/신성한 샘): 확정된 신격·성별화·신성 원천을 카드 안에 표시(재주 탭)
      //   신격 선택 특성은 클래스별로 슬러그가 다름(클레릭=deity-cleric, 챔피언=deity-champion) — 공통 처리.
      let _classChoiceBox = '';
      if (t === 'special' && typeof featSlug === 'function') {
        const _fslug = featSlug(f);
        if ((_fslug === 'deity-cleric' || _fslug === 'deity-champion') && typeof _deityFeatDisplayHtml === 'function') _classChoiceBox = _deityFeatDisplayHtml();
        else if (_fslug === 'divine-font' && typeof _fontFeatDisplayHtml === 'function') _classChoiceBox = _fontFeatDisplayHtml();
        else if (_fslug === 'devotion-spells' && typeof _devotionFeatDisplayHtml === 'function') _classChoiceBox = _devotionFeatDisplayHtml();
      }
      div.innerHTML = `
        <div class="feat-card-header" style="display:flex;align-items:center;gap:4px;width:100%;margin-bottom:2px;">
          <span style="color:var(--text);font-size:12px;display:inline-flex;align-items:center;">${iconImg('feat', featData)}${text(f.name || labels[t] + ' 재주')}</span>${typeof _featActionGlyph==='function'?_featActionGlyph(featData):''}${redDot}
          <span style="flex:1;"></span>
          ${choiceBadge ? `<span style="font-size:10px;color:var(--accent);flex-shrink:0;">[${text(choiceBadge)}]</span>` : ''}
          <span class="mobile-only feat-level">${Number(f.level || featData?.feat_level) || 1}</span>
        </div>
        <div class="feat-src"><span style="color:var(--text2);font-size:10px;">${fMeta}</span></div>
        ${fTraits ? `<div class="feat-traits-row">${fTraits}</div>` : ''}
        <div class="feat-detail">
          ${fPrereq}
          <div style="line-height:1.6;">${typeof formatDescActions==='function'?formatDescActions(_descShown,featData):_descShown}</div>
          ${subBox}
          ${_classChoiceBox}
          ${typeof _buildFeatActionCard==='function'?_buildFeatActionCard(featData):''}
        </div>`;
      div.addEventListener('click', (e) => {
        if (e.target.closest('button,a,input')) return;
        _toggleFeatAccordion(div);
      });
      el.appendChild(div);
    });
  });

  // 소속 항목이 없는 단락은 박스째 숨김(빈 컨테이너 → 부모 .box display:none). CSS :has 백업 + 확실한 JS 처리.
  ['feats-special','feats-subclass','heritage-display','feats-ancestry','feats-class','feats-general','feats-skill','feats-archetype','feats-other'].forEach(id => {
    const c = document.getElementById(id);
    const box = c && c.closest('.box');
    if (box) box.style.display = (c.childElementCount === 0) ? 'none' : '';
  });
}

function _toggleFeatAccordion(div) {
  // 다른 열린 아코디언 닫기
  div.parentElement?.querySelectorAll('.feat-entry.expanded').forEach(el => {
    if (el !== div) el.classList.remove('expanded');
  });
  div.classList.toggle('expanded');
}

function cascadeRemoveFeats() {
  if (typeof _checkPrereqs !== 'function') return;
  // _checkPrereqs는 cs_modal.js에 정의 — state.feats 현재 상태 기반으로 판정
  let changed = true;
  while (changed) {
    changed = false;
    for (const type of Object.keys(state.feats)) {
      const arr = state.feats[type];
      if (!Array.isArray(arr)) continue;
      for (let j = arr.length - 1; j >= 0; j--) {
        const f = arr[j];
        if (!f?.name) continue;
        const fData = getFeat(featSlug(f));   // slug 기반(이름 매칭 폐지)
        if (fData?.prerequisites && !_checkPrereqs(fData.prerequisites)) {
          if (state.spells?.innate) state.spells.innate = state.spells.innate.filter(s => featSlug(s._sourceFeat) !== featSlug(f));
          // 성장에서도 제거 (slug 기준 — 저장명 드리프트 무관)
          const _fs = featSlug(f);
          for (const lv of Object.keys(state.growth || {})) {
            for (const k of Object.keys(state.growth[lv] || {})) {
              if (featSlug(state.growth[lv][k]) === _fs) delete state.growth[lv][k];
            }
          }
          arr.splice(j, 1);
          changed = true;
        }
      }
    }
  }
  // grant_feat / feat_pick으로 부여된 재주 연쇄 정리 (A→B→C 재귀). slug 기준(번역명 무관).
  const _fslug = (typeof featSlug === 'function') ? featSlug : (x => (x && (x.id || x.name)) || x);
  let grantChanged = true;
  while (grantChanged) {
    grantChanged = false;
    const allFeatSlugs = new Set();
    for (const arr of Object.values(state.feats)) {
      if (Array.isArray(arr)) arr.forEach(f => { if (f?.name || f?.id) allFeatSlugs.add(_fslug(f)); });
    }
    for (const type of Object.keys(state.feats)) {
      const arr = state.feats[type];
      if (!Array.isArray(arr)) continue;
      for (let j = arr.length - 1; j >= 0; j--) {
        if (arr[j]?._grantedBy && !allFeatSlugs.has(_fslug(arr[j]._grantedBy))) {
          // 선천 주문도 함께 제거 (slug 기준)
          if (arr[j].name && state.spells?.innate) {
            state.spells.innate = state.spells.innate.filter(s => _fslug(s._sourceFeat) !== _fslug(arr[j]));
          }
          // 성장에서도 제거 (slug 기준)
          const _js = _fslug(arr[j]);
          for (const lv of Object.keys(state.growth || {})) {
            for (const k of Object.keys(state.growth[lv] || {})) {
              if (_fslug(state.growth[lv][k]) === _js) delete state.growth[lv][k];
            }
          }
          arr.splice(j, 1);
          grantChanged = true;
        }
      }
    }
  }
  // 선천 주문 최종 정리 (slug 기준)
  if (state.spells?.innate) {
    const allSlugs2 = new Set();
    for (const arr of Object.values(state.feats)) {
      if (Array.isArray(arr)) arr.forEach(f => { if (f?.name || f?.id) allSlugs2.add(_fslug(f)); });
    }
    state.spells.innate = state.spells.innate.filter(s => !s._sourceFeat || allSlugs2.has(_fslug(s._sourceFeat)));
  }
}

function removeFeat(t, i) {
  const feat = state.feats[t][i];
  const featName = feat?.name?.split(' (')[0].trim() || '';
  // 재주로 얻은 선천 주문 + 집중 주문 제거 (출처 slug 기준 공용 정본)
  if (feat?.name) removeSpellsBySource(feat);
  // 재주로 부여된 무기 제거 (grant_weapon) — slug 기준(이름 편집 무관, applyFeatEffects 정리와 일치)
  if (feat) {
    const _fslug = featSlug(feat);
    if (_fslug) state.weapons = state.weapons.filter(w => featSlug(w._fromFeat) !== _fslug);
  }

  // 부여 효과(지식·기술숙련·숙련도 등) 정리는 출처 기반 — splice 후 recalcAll이 이 재주를 수집/재적용하지
  //   않으므로 자동으로 사라진다(applyFeatEffects의 clear+rebuild가 prevRank로 복원, assignLoreSlots가 재배정).
  //   ⚠ 이름·값 기반 수동 정리(if 숙련===2 then 0) 금지: base나 다른 출처의 동일 부여를 오삭제한다.
  state.feats[t].splice(i,1);
  cascadeRemoveFeats();
  recalcAll(); renderFeats(); save();
}

// ═══════════════════════════════════════════════
//  LEARN SPELLS — 주문 배우기 (주문 탭에서 직접)
// ═══════════════════════════════════════════════

function _hasUnlearnedSpells() {
  if (!state.selectedClass?.casting) return false;
  const lv = getLevel();
  const cid = state.selectedClass.id;
  const spellData = (typeof CLASS_SPELL_TABLE !== 'undefined' && CLASS_SPELL_TABLE[cid]) ? CLASS_SPELL_TABLE[cid][Math.min(lv,20)] : null;
  if (!spellData) return false;

  if (state.selectedClass.casting === 'spontaneous') {
    // 캔트립 체크
    const cantripMax = (spellData.cantrips || 5) + (state._fb?.cantrip_bonus || 0);
    const cantripCount = (state.spells.cantrip || []).filter(s => s).length;
    if (cantripCount < cantripMax) return true;
    // 각 랭크 주문
    const slots = spellData.slots || [];
    for (let r = 1; r <= 10; r++) {
      const max = slots[r-1] || 0;
      if (max <= 0) continue;
      const known = (state.spells.known || []).filter(s => s.rank === r && !s._auto).length;
      if (known < max) return true;
    }
  } else if (state.selectedClass.casting === 'prepared') {
    // 주문서 캐스터 (wizard/witch): familiarSpells 체크
    if (typeof FAMILIAR_INIT !== 'undefined' && FAMILIAR_INIT[cid]) {
      const init = FAMILIAR_INIT[cid];
      // 캔트립
      const cantripMax = init.cantrip || 5;
      const cantripCount = (state.familiarSpells?.cantrip || []).length;
      if (cantripCount < cantripMax) return true;
      // 1랭크 초기 주문
      const rank1Max = init.rank1 || 5;
      const rank1Count = (state.familiarSpells?.[1] || []).length;
      if (rank1Count < rank1Max) return true;
    }
  }
  return false;
}

var _learnSpellRank = 0; // 현재 선택된 배우기 탭 (0=캔트립)

function openLearnSpellsPanel() {
  if (!state.selectedClass?.casting) return;
  const cid = state.selectedClass.id;
  const lv = getLevel();

  // 랭크별 슬롯 정보 계산
  const ranks = _calcLearnableRanks(cid, lv);
  if (!ranks) return;

  // 첫 번째 미완료 랭크 찾기
  _learnSpellRank = 0;
  for (const r of ranks) {
    if (r.current < r.max) { _learnSpellRank = r.rank; break; }
  }

  _learnSpellRanks = ranks;
  _renderLearnSpellsModal();
}

function _calcLearnableRanks(cid, lv) {
  const ranks = [];
  const casting = state.selectedClass?.casting;

  if (casting === 'spontaneous') {
    const spellData = (typeof CLASS_SPELL_TABLE !== 'undefined' && CLASS_SPELL_TABLE[cid])
      ? CLASS_SPELL_TABLE[cid][Math.min(lv,20)] : null;
    if (!spellData) return null;
    // 캔트립
    const cantripMax = (spellData.cantrips || 5) + (state._fb?.cantrip_bonus || 0);
    const cantripCount = (state.spells.cantrip || []).filter(s => s).length;
    ranks.push({rank:0, label:'캔트립', max:cantripMax, current:cantripCount});
    // 랭크별
    const slots = spellData.slots || [];
    for (let r = 1; r <= 10; r++) {
      const max = slots[r-1] || 0;
      if (max <= 0) continue;
      const known = (state.spells.known || []).filter(s => s.rank === r && !s._auto).length;
      ranks.push({rank:r, label:`${r}랭크`, max, current:known});
    }
  } else if (casting === 'prepared' && typeof FAMILIAR_INIT !== 'undefined' && FAMILIAR_INIT[cid]) {
    // 주문서 캐스터 (위저드/위치)
    const init = FAMILIAR_INIT[cid];
    const maxRank = Math.min(10, Math.ceil(lv / 2));
    // 캔트립
    const cantripMax = init.cantrip || 10;
    const cantripCount = (state.familiarSpells?.cantrip || []).length;
    ranks.push({rank:0, label:'캔트립', max:cantripMax, current:cantripCount});
    // 1랭크 초기
    const rank1Max = init.rank1 || 5;
    const rank1Count = (state.familiarSpells?.[1] || []).length;
    ranks.push({rank:1, label:'1랭크', max:rank1Max, current:rank1Count});
    // 2랭크 이상: 레벨업마다 2개씩 (간소화 — 최대 랭크까지 표시)
    for (let r = 2; r <= maxRank; r++) {
      const count = (state.familiarSpells?.[r] || []).length;
      ranks.push({rank:r, label:`${r}랭크`, max:count + 99, current:count}); // 주문서는 제한 없음
    }
  }
  return ranks.length > 0 ? ranks : null;
}

var _learnSpellRanks = [];

// 주문 배우기 모달 진행도 탭 바 HTML — 랭크별 current/max·경고색. 공용 정본(구: 렌더/갱신 2곳 동일 복붙).
function _learnSpellTabBarHtml() {
  let tabHtml = '';
  _learnSpellRanks.forEach(r => {
    const active = _learnSpellRank === r.rank ? 'active' : '';
    const isFull = r.current >= r.max;
    const warn = (!isFull && r.max < 99) ? ' style="color:#f44336;"' : '';
    const countStr = r.max >= 99 ? `${r.current}` : `${r.current}/${r.max}`;
    tabHtml += `<span class="spell-subtab ${active}" onclick="_learnSpellRank=${r.rank};_refreshLearnSpellsList()">${r.label} <b${warn}>${countStr}</b></span>`;
  });
  return `<div style="display:flex;flex-wrap:wrap;gap:2px;padding:4px 0;">${tabHtml}</div>`;
}

function _renderLearnSpellsModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  document.getElementById('modal-title').textContent = '주문 배우기';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) { searchEl.style.display = ''; searchEl.value = ''; }
  const fbar = document.getElementById('modal-filterbar');
  const footer = document.querySelector('#modal-overlay .modal-footer');
  if (footer) footer.style.display = 'none';

  // ── 진행도 탭 바 생성 (공용 _learnSpellTabBarHtml) ──
  if (fbar) fbar.innerHTML = _learnSpellTabBarHtml();

  // 인라인 아코디언 방식 — 우측 상세 패널 숨기고 목록을 전체폭으로 (closeModal이 초기화)
  const detail = document.getElementById('modal-detail');
  if (detail) detail.style.display = 'none';
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.width = '100%'; listEl.style.borderRight = 'none'; }

  _refreshLearnSpellsList();
  modalType = 'learn-spells';
}

function _refreshLearnSpellsList() {
  // 탭 active 상태 갱신
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) {
    fbar.querySelectorAll('.spell-subtab').forEach(tab => {
      const match = tab.textContent.match(/^(\d)랭크/) || tab.textContent.match(/^캔트립/);
      if (!match) return;
      const rank = tab.textContent.startsWith('캔트립') ? 0 : parseInt(match[1]);
      tab.classList.toggle('active', rank === _learnSpellRank);
    });
  }

  // 주문 목록 필터링
  const r = _learnSpellRank;
  const q = (document.getElementById('modal-search')?.value || '').toLowerCase();
  let classTrad = state.selectedClass?.tradition || '';
  if (classTrad === 'any' && state.selectedSubclass) {
    classTrad = (typeof _subclassTradition === 'function' ? _subclassTradition() : state.selectedSubclass.tradition) || classTrad;
  }

  const _deitySet = (typeof deitySpellSlugSet === 'function') ? deitySpellSlugSet() : new Set();  // 신격 주문=전통 무관 편입
  const filtered = (typeof _allSpells === 'function' ? _allSpells() : []).filter(sp => {
    if (classTrad && classTrad !== 'any' && sp.traditions && !sp.traditions.includes(classTrad) && !_deitySet.has(sp.id)) return false;
    if (r === 0) { if (!sp.is_cantrip) return false; }
    else { if (sp.is_cantrip || sp.is_focus) return false; if (sp.rank !== r) return false; }
    if (sp.is_focus) return false;
    if (q && !sp.name_ko.includes(q) && !sp.name_en.toLowerCase().includes(q)) return false;
    return true;
  });

  // 이미 배운 주문 표시 (slug 기준 — 번역명 무관)
  const _sSlug = (typeof spellSlug === 'function') ? spellSlug : (x => (x && x.name) || x);
  const learnedNames = new Set();
  const isSpellbook = state.selectedClass?.casting === 'prepared';
  if (isSpellbook) {
    // 주문서 캐스터: familiarSpells에서 확인
    if (r === 0) { (state.familiarSpells?.cantrip || []).forEach(n => { if (n) learnedNames.add(_sSlug(n)); }); }
    else { (state.familiarSpells?.[r] || []).forEach(n => { if (n) learnedNames.add(_sSlug(n)); }); }
  } else {
    if (r === 0) { (state.spells.cantrip || []).forEach(s => { if (s?.name || s?.id) learnedNames.add(_sSlug(s)); }); }
    else { (state.spells.known || []).filter(s => s.rank === r).forEach(s => { if (s?.name || s?.id) learnedNames.add(_sSlug(s)); }); }
  }

  const container = document.getElementById('modal-options');
  if (!container) return;
  container.innerHTML = '';
  if (!filtered.length) {
    container.innerHTML = '<div style="padding:24px 16px;text-align:center;color:var(--text2);font-size:13px;">해당 조건에 맞는 주문이 없습니다.</div>';
    return;
  }
  filtered.forEach(sp => {
    const isLearned = learnedNames.has(_sSlug(sp));
    const row = document.createElement('div');
    row.className = 'opt-row' + (isLearned ? ' selected' : '');
    const actions = (typeof getActionIcons === 'function') ? getActionIcons(sp.actions) : '';
    const ic = (typeof iconImg === 'function') ? iconImg('spell', sp) : '';
    row.innerHTML = `
      <span class="opt-row-name" style="flex:1;display:inline-flex;align-items:center;min-width:0;">${ic}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${sp.name_ko} <span style="color:var(--text2);font-size:11px;">${sp.name_en}</span></span></span>
      ${actions ? `<span style="font-size:11px;color:var(--accent);margin-right:6px;">${actions}</span>` : ''}
      <button class="ls-learn-btn${isLearned ? ' learned' : ''}">${isLearned ? '취소' : '배우기'}</button>
      <span class="ls-chevron">▾</span>`;
    // 습득/취소 — 행 펼침과 분리 (정보만 보고 싶을 때 습득되지 않도록)
    const btn = row.querySelector('.ls-learn-btn');
    if (btn) btn.onclick = (e) => {
      e.stopPropagation();
      if (isLearned) _unlearnSpellFromModal(sp, r);
      else _learnSpellFromModal(sp, r);
    };
    // 행 클릭 → 인라인 아코디언 펼침/접힘 (재주 탭과 동일)
    row.onclick = () => _toggleLearnSpellRow(row, sp);
    container.appendChild(row);
  });

}

// 주문 한 항목 아코디언 토글 (재주 탭 패턴 — 인라인 상세, 데스크톱/모바일 공통)
function _toggleLearnSpellRow(row, sp) {
  const existing = row.nextElementSibling;
  if (existing && existing.classList.contains('opt-row-detail') && existing.classList.contains('open')) {
    existing.classList.remove('open');
    row.classList.remove('expanded');
    return;
  }
  const container = document.getElementById('modal-options');
  if (container) {
    container.querySelectorAll('.opt-row-detail.open').forEach(d => d.classList.remove('open'));
    container.querySelectorAll('.opt-row.expanded').forEach(rr => rr.classList.remove('expanded'));
  }
  row.classList.add('expanded');
  let dd = row.nextElementSibling;
  if (!dd || !dd.classList.contains('opt-row-detail')) {
    dd = document.createElement('div');
    dd.className = 'opt-row-detail';
    row.after(dd);
  }
  dd.innerHTML = _learnSpellDetailHtml(sp);
  dd.classList.add('open');
}

// 주문 상세 HTML (showItemDetail의 주문 분기와 동일 포맷 — 메타 + 본문 + 주사위 버튼 + 출처)
//   memorize·상세 팝업·인라인 아코디언 3곳 공용 → 여기 한 곳만 고치면 전 표면 반영.
function _learnSpellDetailHtml(item) {
  const _tt = (t) => (typeof traitTag === 'function') ? traitTag(t) : `<span class="tag">${t}</span>`;
  const rankStr = item.is_cantrip ? '캔트립' : item.is_focus ? '집중' : `랭크 ${item.rank}`;
  const spTraits = [...(item.traditions || []), ...(item.traits || [])].map(_tt).join('');
  const tags = `<div style="margin-bottom:4px;"><span class="tag-meta">${rankStr}</span> <span class="spell-actions">${item.actions || ''}</span></div>${spTraits ? '<div style="margin-bottom:6px;">' + spTraits + '</div>' : ''}`;
  // ── 주사위 굴림 버튼(공격/피해) — 공격 주문=주문 명중, 피해 있는 주문=피해 굴림 ──
  const _esc = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const _bs = 'display:inline-flex;align-items:center;gap:5px;padding:5px 12px;background:var(--accent);color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;';
  let diceBtns = '';
  const _atkEl = document.getElementById(item.is_focus ? 'spell-atk-val-focus' : 'spell-atk-val');
  const _atk = _atkEl ? (parseInt(String(_atkEl.textContent).replace(/[^0-9\-]/g, '')) || 0) : 0;
  if (item.isAttack) {
    diceBtns += `<button style="${_bs}" onclick="if(typeof DiceRoller!=='undefined')DiceRoller.rollCheck(${_atk},'주문 명중: ${_esc(item.name_ko)}')"><pf-icon name=die></pf-icon> 주문 명중 ${_atk >= 0 ? '+' : ''}${_atk}</button>`;
  }
  if (item.damageFormula) {
    const _dlabel = (item.damageParts || []).map(d => d.formula).join(' + ') || item.damageFormula;
    diceBtns += `<button style="${_bs}" onclick="if(typeof DiceRoller!=='undefined')DiceRoller.rollDamage('${_esc(item.damageFormula)}','주문 피해: ${_esc(item.name_ko)}')"><pf-icon name=die></pf-icon> ${_dlabel}</button>`;
  }
  const diceRow = diceBtns ? `<div style="display:flex;gap:8px;margin:2px 0 8px;flex-wrap:wrap;">${diceBtns}</div>` : '';
  const spellMeta = (typeof _spellMetaHtml === 'function') ? _spellMetaHtml(item) : '';   // 공용 정본
  let desc = item.desc || item.summary || '';
  desc = (typeof _stripSpellMetaFromDesc === 'function') ? _stripSpellMetaFromDesc(desc) : desc;
  const spellNotes = (typeof getSpellFeatNotes === 'function') ? getSpellFeatNotes(item.name_ko || '') : '';
  const body = (typeof formatDescActions === 'function') ? formatDescActions(desc, item) : desc;
  // ── 출처(publication) — 종족/클래스와 동일 패턴 ──
  const _src = (typeof _pubTitleKo === 'function') ? _pubTitleKo(item._doc && item._doc.system && item._doc.system.publication && item._doc.system.publication.title) : '';
  const srcLine = _src ? `<div style="font-size:11px;color:var(--text2);font-style:italic;margin-top:6px;">출처: ${_src}</div>` : '';
  return `${tags}${diceRow}${spellMeta}<div style="font-size:13px;line-height:1.6;">${body}${spellNotes}</div>${srcLine}`;
}

// 주문 행 클릭 시 팝업 대신 인라인 아코디언으로 상세 펼침/접힘 (형식 통일: 주문 배우기/기억 모달과 동일)
function toggleSpellInline(nameEl, name) {
  const row = nameEl.closest('.spell-slot-row');
  if (!row) { if (typeof showInfo === 'function') showInfo('spell', name); return; }
  const sib = row.nextElementSibling;
  // 이미 펼쳐져 있으면 접기
  if (sib && sib.classList && sib.classList.contains('spell-inline-detail')) {
    sib.remove();
    row.classList.remove('spell-row-open');
    return;
  }
  // 같은 컨테이너 내 다른 펼침은 닫기 (한 번에 하나)
  const cont = row.parentElement;
  if (cont) cont.querySelectorAll(':scope > .spell-inline-detail').forEach(d => {
    if (d.previousElementSibling) d.previousElementSibling.classList.remove('spell-row-open');
    d.remove();
  });
  const sp = getSpell(name) || getSpell((name || '').split(' (')[0].trim());
  const detail = document.createElement('div');
  detail.className = 'spell-inline-detail';
  detail.innerHTML = (sp && typeof _learnSpellDetailHtml === 'function')
    ? _learnSpellDetailHtml(sp)
    : '<span style="color:var(--text2);font-size:12px;">상세 정보가 없습니다.</span>';
  row.classList.add('spell-row-open');
  row.insertAdjacentElement('afterend', detail);
}

// 장비 카드 클릭 시 팝업 대신 인라인 아코디언으로 상세 펼침/접힘 (주문과 동일 언어)
function toggleEquipInline(mainEl, idx) {
  const card = mainEl.closest('.equip-card');
  const e = state.equip[idx];
  const eqType = !e ? 'gear' : (e._type === 'weapon' ? 'weapon' : (e._type === 'armor' ? 'armor' : (e._type === 'shield' ? 'shield' : 'gear')));
  if (!card) { if (typeof showInfo === 'function') showInfo(eqType, e?.name || ''); return; }
  // 부착된 룬 행은 카드의 자식 → 카드 다음 형제 중 inline-detail만 탐색
  let sib = card.nextElementSibling;
  if (sib && sib.classList && sib.classList.contains('equip-inline-detail')) {
    sib.remove();
    card.classList.remove('equip-open');
    return;
  }
  // 전체 장비 목록에서 다른 펼침 닫기 (한 번에 하나)
  const listEl = document.getElementById('equip-list');
  if (listEl) listEl.querySelectorAll('.equip-inline-detail').forEach(d => {
    if (d.previousElementSibling) d.previousElementSibling.classList.remove('equip-open');
    d.remove();
  });
  const detail = document.createElement('div');
  detail.className = 'equip-inline-detail';
  detail.innerHTML = (typeof infoCardHtml === 'function' && typeof _infoResolveItem === 'function')
    ? infoCardHtml(_infoResolveItem(eqType, e?.name || ''), eqType, false)
    : '<span style="color:var(--text2);font-size:12px;">상세 정보가 없습니다.</span>';
  card.classList.add('equip-open');
  card.insertAdjacentElement('afterend', detail);
}

// 행동 카드 클릭 시 팝업 대신 인라인 아코디언으로 전체 설명 펼침/접힘 (주문·장비와 동일 언어, v0.44 FVTT 이행)
function toggleActionInline(cardEl) {
  const detail = cardEl.nextElementSibling;
  if (!detail || !detail.classList || !detail.classList.contains('action-inline-detail')) return;
  const isOpen = detail.classList.contains('open');
  // 한 번에 하나 (탭 전체)
  document.querySelectorAll('.action-inline-detail.open').forEach(d => {
    d.classList.remove('open');
    if (d.previousElementSibling) d.previousElementSibling.classList.remove('action-card-open');
  });
  if (!isOpen) { detail.classList.add('open'); cardEl.classList.add('action-card-open'); }
}

function _learnSpellFromModal(sp, rank) {
  const isSpellbook = state.selectedClass?.casting === 'prepared';

  if (isSpellbook) {
    // 주문서 캐스터: familiarSpells에 추가
    if (!state.familiarSpells) state.familiarSpells = {};
    const key = rank === 0 ? 'cantrip' : rank;
    if (!state.familiarSpells[key]) state.familiarSpells[key] = [];
    // (familiarSpells는 아직 name 기반 저장 — growth 파생과 정합 유지. slug 전환은 growth 서브시스템 동시 이관 필요=후속)
    const _sameSp = (a, b) => (typeof spellSame === 'function') ? spellSame(a, b) : (a?.name || a) === (b?.name || b);
    if (!state.familiarSpells[key].some(x => _sameSp(x, sp))) {
      state.familiarSpells[key].push(sp.name_ko);
    }
  } else {
    // 즉흥형: spells에 추가 (id=slug 저장, name=표시캐시)
    if (rank === 0) {
      const cantripSlots = state.cantripSlots || 5;
      const cantrips = state.spells.cantrip || [];
      let idx = cantrips.findIndex(s => !s);
      if (idx < 0 && cantrips.length < cantripSlots) idx = cantrips.length;
      if (idx < 0) return;
      state.spells.cantrip[idx] = {id: sp.id, name: sp.name_ko, rank: 0};
    } else {
      if (!state.spells.known) state.spells.known = [];
      state.spells.known.push({id: sp.id, name: sp.name_ko, rank: rank});
    }
  }

  renderSpells();
  save();
  _refreshLearnSpellsUI();
}

function _unlearnSpellFromModal(sp, rank) {
  const isSpellbook = state.selectedClass?.casting === 'prepared';

  const _same = (a, b) => (typeof spellSame === 'function') ? spellSame(a, b) : (a?.name || a) === (b?.name || b);
  if (isSpellbook) {
    const key = rank === 0 ? 'cantrip' : rank;
    if (state.familiarSpells?.[key]) {
      const idx = state.familiarSpells[key].findIndex(x => _same(x, sp));
      if (idx >= 0) state.familiarSpells[key].splice(idx, 1);
    }
  } else {
    if (rank === 0) {
      const idx = (state.spells.cantrip || []).findIndex(s => s && _same(s, sp) && !s._auto);
      if (idx >= 0) state.spells.cantrip.splice(idx, 1);
    } else {
      const idx = (state.spells.known || []).findIndex(s => s && _same(s, sp) && s.rank === rank && !s._auto);
      if (idx >= 0) state.spells.known.splice(idx, 1);
    }
  }

  renderSpells();
  save();
  _refreshLearnSpellsUI();
}

function _refreshLearnSpellsUI() {
  const cid = state.selectedClass?.id;
  const lv = getLevel();
  _learnSpellRanks = _calcLearnableRanks(cid, lv) || [];
  // 탭 바 진행도 갱신
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = _learnSpellTabBarHtml();   // 공용 정본
  // 목록 갱신
  _refreshLearnSpellsList();
}

function updateSlotChecks(rank) {
  const max = parseInt(document.getElementById(`slots-max-${rank}`)?.value||0);
  const td = document.getElementById(`slot-checks-${rank}`);
  if (!td) return;
  td.innerHTML = '';
  for (let i=0; i<max; i++) {
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'slot-check';
    cb.onchange = () => save();
    td.appendChild(cb);
  }
}

// ═══════════════════════════════════════════════
//  EQUIPMENT BROWSE MODAL
// ═══════════════════════════════════════════════

let equipBrowseTab = 'weapon';
let equipBrowseSubTab = '';
// 무기 추가 전용 브라우저 상태(Pathbuilder식: 카테고리 상단 탭 + 표준/마법 하위 탭)
let equipBrowseMode = 'equip';          // 'equip'(장비 전체) | 'weapon'(무기 전용)
let weaponBrowseCat = '';               // '' | simple | martial | advanced | unarmed | proficient
let weaponBrowseKind = 'standard';      // standard(레벨0) | magic(레벨1+)

// kind: 'gear'(기본 — 장비 탭의 「장비 추가」. 무기는 공격 탭, 갑옷·방패는 방어 탭에서 넣는다)
//       'shield'(방어 탭 「방패 변경」) | 'all'(제조법 — 무기·방어구·방패·장비 전부)
let gearBrowseCat = '';   // '' | gear | consumable | ammo | treasure | rune
const GEAR_BROWSE_CATS = [['', '전체'], ['gear', '장비'], ['consumable', '소모품'], ['ammo', '탄환'], ['treasure', '보물'], ['rune', '룬']];
function switchGearCat(cat) {
  gearBrowseCat = cat;
  document.querySelectorAll('#gear-cat-tabs .equip-tab').forEach(t => t.classList.toggle('active', (t.dataset.cat || '') === cat));
  renderEquipBrowseItems();
}
function openEquipBrowse(kind) {
  kind = (kind === 'shield' || kind === 'all') ? kind : 'gear';
  equipBrowseMode = 'equip';
  _equipGiveMode = null;   // 방어 「변경」 자동착용 플래그 초기화(일반 장비추가는 착용 안 함)
  modalType = 'equip-browse';
  modalSelected = null;
  modalContext = null;

  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  document.getElementById('modal-search').value = '';
  document.getElementById('modal-title').textContent = '장비 추가';

  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = '';
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';

  // Inject tab bar
  let tabContainer = document.getElementById('equip-tab-container');
  if (!tabContainer) {
    tabContainer = document.createElement('div');
    tabContainer.id = 'equip-tab-container';
    // ⚠ querySelector('#modal-overlay .modal') 금지(다중 .modal) — #modal-body의 실제 부모에 삽입.
    const modalBody = document.getElementById('modal-body');
    modalBody.parentNode.insertBefore(tabContainer, modalBody);
  }
  tabContainer.style.display = kind === 'shield' ? 'none' : '';
  gearBrowseCat = '';
  tabContainer.innerHTML = kind === 'all' ? `
    <div class="equip-tabs" id="equip-tabs">
      <div class="equip-tab active" onclick="switchEquipTab('weapon')">무기</div>
      <div class="equip-tab" onclick="switchEquipTab('armor')">방어구</div>
      <div class="equip-tab" onclick="switchEquipTab('shield')">방패</div>
      <div class="equip-tab" onclick="switchEquipTab('gear')">장비</div>
    </div>
    <div class="equip-subtabs" id="equip-subtabs" style="display:none;"></div>` : (kind === 'gear' ? `
    <div class="equip-tabs" id="gear-cat-tabs">
      ${GEAR_BROWSE_CATS.map(([id, ko]) => `<div class="equip-tab${id === '' ? ' active' : ''}" data-cat="${id}" onclick="switchGearCat('${id}')">${ko}</div>`).join('')}
    </div>
    <div class="equip-subtabs" id="equip-subtabs" style="display:none;"></div>` : '<div class="equip-subtabs" id="equip-subtabs" style="display:none;"></div>');

  // Replace footer with currency
  const footer = document.querySelector('#modal-overlay .modal-footer');
  footer.innerHTML = `<div class="modal-currency" id="modal-currency">
    <div class="modal-currency-item">${coinIcon('pp',20)}<span class="coin-val" id="mc-pp">${document.getElementById('cur-pp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('gp',20)}<span class="coin-val" id="mc-gp">${document.getElementById('cur-gp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('sp',20)}<span class="coin-val" id="mc-sp">${document.getElementById('cur-sp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('cp',20)}<span class="coin-val" id="mc-cp">${document.getElementById('cur-cp')?.value||0}</span></div>
  </div>
  <button class="btn btn-cancel" onclick="closeModal()" style="width:100%;padding:12px;font-size:14px;margin-top:6px;">닫기</button>`;

  equipBrowseSubTab = '';
  if (kind === 'all') { equipBrowseTab = 'weapon'; switchEquipTab('weapon'); return; }
  equipBrowseTab = kind;
  if (kind === 'gear') return DesktopGear.open();
  if (typeof _hideCustomEquipForm === 'function') _hideCustomEquipForm();
  renderEquipBrowseItems();
}

function switchEquipTab(tab) {
  equipBrowseTab = tab;
  equipBrowseSubTab = '';
  document.querySelectorAll('#equip-tabs .equip-tab').forEach(t => t.classList.remove('active'));
  const tabMap = {weapon:0, armor:1, shield:2, gear:3, custom:4};
  const tabs = document.querySelectorAll('#equip-tabs .equip-tab');
  if (tabs[tabMap[tab]]) tabs[tabMap[tab]].classList.add('active');

  // 커스텀 탭이면 목록 대신 입력 폼 표시
  if (tab === 'custom') {
    const subContainer = document.getElementById('equip-subtabs');
    subContainer.innerHTML = '';
    subContainer.style.display = 'none';
    // 검색 바 숨김
    const searchEl = document.getElementById('modal-search');
    if (searchEl) searchEl.style.display = 'none';
    _renderCustomEquipForm();
    return;
  }

  // 커스텀 폼 숨기고 목록 구조 복원
  _hideCustomEquipForm();

  // 검색 바 표시 (다른 탭 복귀 시)
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = '';

  const subContainer = document.getElementById('equip-subtabs');
  let cats = [];
  if (_equipUseFvtt()) {
    if (tab === 'weapon') cats = [...new Set(PF2eEquip.legacyList({type:'weapon'}).map(w => w.category))];
    else if (tab === 'armor') cats = [...new Set(PF2eEquip.legacyList({type:'armor'}).map(a => a.category))];
  }
  // 미로드 시 cats=[] → renderEquipBrowseItems가 데이터 로드 후 재렌더

  if (cats.length > 0) {
    subContainer.innerHTML = `<div class="equip-subtab active" onclick="switchEquipSubTab('')">전체</div>` +
      cats.map(c => `<div class="equip-subtab" onclick="switchEquipSubTab('${c}')">${c}</div>`).join('');
    subContainer.style.display = '';
  } else {
    subContainer.innerHTML = '';
    subContainer.style.display = 'none';
  }
  renderEquipBrowseItems();
}

function switchEquipSubTab(sub) {
  equipBrowseSubTab = sub;
  document.querySelectorAll('#equip-subtabs .equip-subtab').forEach(t => t.classList.remove('active'));
  if (!sub) {
    document.querySelector('#equip-subtabs .equip-subtab')?.classList.add('active');
  } else {
    document.querySelectorAll('#equip-subtabs .equip-subtab').forEach(s => { if (s.textContent === sub) s.classList.add('active'); });
  }
  renderEquipBrowseItems();
}

// ── FVTT 장비 카탈로그 로드 게이트 (P3) ──
let _equipDataReady = false;
let _equipDataPromise = null;
function _equipUseFvtt() { return typeof PF2eEquip !== 'undefined' && typeof PF2eData !== 'undefined' && _equipDataReady; }
function _ensureEquipData() {
  if (_equipDataReady) return Promise.resolve(true);
  if (_equipDataPromise) return _equipDataPromise;
  if (typeof PF2eData === 'undefined' || typeof PF2eEquip === 'undefined') return Promise.resolve(false);
  _equipDataPromise = Promise.all([PF2eData.loadCategory('equipment'), PF2eEquip.init()])
    .then(() => { _equipDataReady = true; return true; })
    .catch(e => { console.warn('FVTT 장비 데이터 로드 실패 → 레거시 DB 사용', e); return false; });
  return _equipDataPromise;
}

// FVTT 혈통/유산/배경/클래스 카탈로그 사전 로드 (P4) — 미준비 시 모달이 레거시 폴백
let _ancDataPromise = null;
function _ensureAncData() {
  if (typeof PF2eAnc === 'undefined' || typeof PF2eData === 'undefined') return Promise.resolve(false);
  const bgReady = (typeof PF2eBg === 'undefined') || PF2eBg.ready();
  const clsReady = (typeof PF2eClass === 'undefined') || PF2eClass.ready();
  if (PF2eAnc.ready() && bgReady && clsReady) return Promise.resolve(true);
  if (_ancDataPromise) return _ancDataPromise;
  _ancDataPromise = Promise.all([
    PF2eAnc.init(),
    (typeof PF2eBg !== 'undefined' ? PF2eBg.init() : Promise.resolve()),
    (typeof PF2eClass !== 'undefined' ? PF2eClass.init() : Promise.resolve()),
  ]).then(() => true)
    .catch(e => { console.warn('FVTT 혈통/유산/배경/클래스 데이터 로드 실패', e); return false; });
  return _ancDataPromise;
}

// ── 전 카탈로그 로딩 게이트 (레거시 폴백 제거의 전제) ──
// 모든 FVTT 어댑터(장비/혈통/유산/배경/클래스/신격/주문/재주/행동)를 한 번에 준비.
// 캐릭터 복원(loadData)·모달·스탯계산이 카탈로그를 필요로 하므로, 준비 전엔 복원을 지연 후 재실행.
let _catalogsReady = false, _catalogsPromise = null;
function catalogsReady() { return _catalogsReady; }
// 카탈로그 준비 전에 렌더된 @link 참조(.ref-link[data-ref] — 미해소 시 영문 슬러그 폴백 텍스트)를 정본 한글로 재해소.
// 배경/클래스 모달은 _ensureAncData만으로 열리므로 feats(9.7MB) 등 대용량 로드 전 영문이 그려질 수 있음
// (신고: 갈고리발톱 굴착자 배경의 improvise tool). 준비 완료 시 문서 전체를 소급 교정.
function _rehydrateRefLinks(rootEl) {
  if (typeof PF2eData === 'undefined' || !PF2eData.get) return;
  const els = (rootEl || document).querySelectorAll('span.ref-link[data-ref]');
  els.forEach(el => {
    const ref = el.getAttribute('data-ref') || ''; const i = ref.indexOf('.');
    if (i < 1) return;
    let t = null; try { t = PF2eData.get(ref.slice(0, i), ref.slice(i + 1)); } catch (e) {}
    if (!t) return;
    let name = t.name_ko || t.name; if (!name) return;
    const cur = el.textContent || '';
    const num = cur.match(/([0-9]+)\s*$/); // 조건 값(예: 기절 2) 보존
    if (num && !/[0-9]\s*$/.test(name)) name += ' ' + num[1];
    if (cur !== name) el.textContent = name;
  });
}
// 준비 이후에도 오염 스냅샷(조기 오픈 모달의 아이템 배열 등)에서 그려지는 ref-link를 상시 교정하는 안전망.
// 준비 전 추가분은 스킵(준비 완료 시점의 전체 하이드레이트가 일괄 처리).
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
  try {
    new MutationObserver(muts => {
      if (!_catalogsReady) return;
      for (const m of muts) for (const n of m.addedNodes) {
        if (!n || n.nodeType !== 1) continue;
        try { if (n.matches && n.matches('span.ref-link[data-ref]')) { _rehydrateRefLinks(n.parentNode || document); } else if (n.querySelector && n.querySelector('span.ref-link[data-ref]')) _rehydrateRefLinks(n); } catch (e) {}
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
}
function _ensureAllCatalogs() {
  if (_catalogsReady) return Promise.resolve(true);
  if (_catalogsPromise) return _catalogsPromise;
  // ⚠ 2단계 로딩 필수: 어댑터 init은 _build()에서 desc를 enrichDesc로 미리 구워 캐시하는데,
  // enrichDesc의 @link 해소는 "그 시점에 로드된 카테고리"만 가능. 전 어댑터를 동시에 init하면
  // 먼저 끝난 어댑터(배경 등 작은 파일)가 feats/conditions 로드 전에 desc를 영문 슬러그로 스냅샷한다
  // (신고 사례: 고고학자 배경의 "additional lore"). → ①전 카테고리 로드 → ②어댑터 init → ③선행 init분 rebuild.
  const CATS = ['equipment', 'conditions', 'ancestries', 'heritages', 'backgrounds', 'classes', 'deities', 'spells', 'feats', 'actions', 'effects'];
  const ADAPTERS = [typeof PF2eEquip !== 'undefined' ? PF2eEquip : null,
    typeof PF2eAnc !== 'undefined' ? PF2eAnc : null, typeof PF2eBg !== 'undefined' ? PF2eBg : null,
    typeof PF2eClass !== 'undefined' ? PF2eClass : null, typeof PF2eDeity !== 'undefined' ? PF2eDeity : null,
    typeof PF2eSpell !== 'undefined' ? PF2eSpell : null, typeof PF2eFeat !== 'undefined' ? PF2eFeat : null,
    typeof PF2eAction !== 'undefined' ? PF2eAction : null].filter(Boolean);
  const _catch = (p) => (p && p.then) ? p.catch(e => { console.warn('카탈로그 init 실패', e); }) : Promise.resolve();
  _catalogsPromise = (async () => {
    if (typeof PF2eData !== 'undefined') await Promise.all(CATS.map(c => _catch(PF2eData.loadCategory(c))));
    // 이 시점(전 카테고리 로드 완료) 이전에 build를 끝낸 어댑터만 영문 스냅샷 가능 → rebuild 대상.
    // (이후의 build는 전 카테고리가 이미 로드돼 있어 항상 정본 해소)
    const stale = ADAPTERS.filter(A => { try { return A.ready && A.ready(); } catch (e) { return false; } });
    await Promise.all(ADAPTERS.map(A => _catch(A.init())));
    for (const A of stale) { try { if (A.rebuild) A.rebuild(); } catch (e) { console.warn('카탈로그 rebuild 실패', e); } }
    _equipDataReady = true; _catalogsReady = true;
    // 준비 전에 이미 그려진 화면(조기 오픈 모달 등)의 영문 링크 소급 교정
    try { if (typeof document !== 'undefined') _rehydrateRefLinks(document); } catch (e) {}
    return true;
  })();
  return _catalogsPromise;
}

function renderEquipBrowseItems() {
  if (document.getElementById('modal-overlay')?.classList.contains('pc-gear-picker')) return DesktopGear.render();
  if (equipBrowseMode === 'weapon') return renderWeaponBrowseItems();
  if (equipBrowseMode === 'armor') return renderArmorBrowseItems();
  // 장비 카탈로그 = FVTT 단일 소스. 미로드면 로드 후 재렌더(로딩 표시).
  const opts = document.getElementById('modal-options');
  if (!_equipDataReady) {
    if (opts) opts.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">장비 데이터 불러오는 중… (5,600여 종)</div>';
    _ensureEquipData().then(ok => {
      if (ok) renderEquipBrowseItems();
      else if (opts) opts.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">장비 데이터를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.</div>';
    });
    return;
  }
  const q = (document.getElementById('modal-search')?.value || '').toLowerCase();
  let items;
  if (equipBrowseTab === 'weapon') items = PF2eEquip.legacyList({ type: 'weapon', search: q });
  else if (equipBrowseTab === 'armor') items = PF2eEquip.legacyList({ type: 'armor', search: q });
  else if (equipBrowseTab === 'shield') items = PF2eEquip.legacyList({ type: 'shield', search: q });
  else { // gear: FVTT 일반 장비/소비품/보물/탄약/용기 + 룬(부착 시스템 큐레이션 보존)
    items = PF2eEquip.legacyList({ search: q }).filter(i => i.damage === undefined && i.ac_bonus === undefined && i.hardness === undefined);
    if (typeof getRuneCatalog === 'function') {
      let runes = (typeof getRuneCatalog === 'function' ? getRuneCatalog() : []);
      if (q) runes = runes.filter(i => (i.name_ko || '').toLowerCase().includes(q) || (i.name_en || '').toLowerCase().includes(q));
      items = [...runes, ...items];
    }
    // 「장비 추가」 창의 분류 탭
    if (gearBrowseCat && document.getElementById('gear-cat-tabs')) {
      const c = gearBrowseCat;
      items = items.filter(i => c === 'rune' ? !!i.runeType
        : i.runeType ? false
        : c === 'treasure' ? i._ptype === 'treasure'
        : c === 'gear' ? (i.invCat === 'gear' && i._ptype !== 'treasure')
        : i.invCat === c);
    }
  }
  if (equipBrowseSubTab) items = items.filter(i => i.category === equipBrowseSubTab);
  renderOptions(items);
}

// ── 무기 추가 전용 브라우저 (Pathbuilder식) ──
function openWeaponBrowse() {
  equipBrowseMode = 'weapon';
  weaponBrowseCat = '';
  weaponBrowseKind = 'standard';
  modalType = 'equip-browse';
  modalSelected = null;
  modalContext = null;

  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  const searchEl = document.getElementById('modal-search');
  if (searchEl) { searchEl.value = ''; searchEl.style.display = ''; }
  document.getElementById('modal-title').textContent = '무기 추가';
  const fbar = document.getElementById('modal-filterbar'); if (fbar) fbar.innerHTML = '';

  let tabContainer = document.getElementById('equip-tab-container');
  if (!tabContainer) {
    tabContainer = document.createElement('div');
    tabContainer.id = 'equip-tab-container';
    // ⚠ document.querySelector('#modal-overlay .modal')은 페이지에 여러 .modal(지식 모달 등)이 있어 엉뚱한 걸 잡음 →
    //   #modal-body의 실제 부모(메인 모달)에 삽입해야 insertBefore가 안전.
    const modalBody = document.getElementById('modal-body');
    modalBody.parentNode.insertBefore(tabContainer, modalBody);
  }
  tabContainer.style.display = '';
  const cats = [['', '전체'], ['simple', '단순'], ['martial', '군용'], ['advanced', '고급'], ['unarmed', '비무장'], ['proficient', '숙련 보유']];
  tabContainer.innerHTML = `
    <div class="equip-tabs" id="weapon-cat-tabs">
      ${cats.map(([id, ko]) => `<div class="equip-tab${id === '' ? ' active' : ''}" onclick="switchWeaponCat('${id}')">${ko}</div>`).join('')}
    </div>
    <div class="equip-subtabs" id="weapon-kind-tabs">
      <div class="equip-subtab active" onclick="switchWeaponKind('standard')">표준</div>
      <div class="equip-subtab" onclick="switchWeaponKind('magic')">마법</div>
    </div>`;

  const footer = document.querySelector('#modal-overlay .modal-footer');
  footer.innerHTML = `<div class="modal-currency" id="modal-currency">
    <div class="modal-currency-item">${coinIcon('pp',20)}<span class="coin-val" id="mc-pp">${document.getElementById('cur-pp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('gp',20)}<span class="coin-val" id="mc-gp">${document.getElementById('cur-gp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('sp',20)}<span class="coin-val" id="mc-sp">${document.getElementById('cur-sp')?.value||0}</span></div>
    <div class="modal-currency-item">${coinIcon('cp',20)}<span class="coin-val" id="mc-cp">${document.getElementById('cur-cp')?.value||0}</span></div>
  </div>
  <button class="btn btn-cancel" onclick="closeModal()" style="width:100%;padding:12px;font-size:14px;margin-top:6px;">닫기</button>`;

  renderWeaponBrowseItems();
}

function switchWeaponCat(cat) {
  weaponBrowseCat = cat;
  const order = ['', 'simple', 'martial', 'advanced', 'unarmed', 'proficient'];
  const tabs = document.querySelectorAll('#weapon-cat-tabs .equip-tab');
  tabs.forEach(t => t.classList.remove('active'));
  const idx = order.indexOf(cat);
  if (tabs[idx]) tabs[idx].classList.add('active');
  renderWeaponBrowseItems();
}

function switchWeaponKind(kind) {
  weaponBrowseKind = kind;
  document.querySelectorAll('#weapon-kind-tabs .equip-subtab').forEach(t => {
    t.classList.toggle('active', (t.textContent === '표준' && kind === 'standard') || (t.textContent === '마법' && kind === 'magic'));
  });
  renderWeaponBrowseItems();
}

function renderWeaponBrowseItems() {
  const opts = document.getElementById('modal-options');
  if (!_equipDataReady) {
    if (opts) opts.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">무기 데이터 불러오는 중…</div>';
    _ensureEquipData().then(ok => {
      if (ok) renderWeaponBrowseItems();
      else if (opts) opts.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">무기 데이터를 불러오지 못했습니다.</div>';
    });
    return;
  }
  const q = (document.getElementById('modal-search')?.value || '').toLowerCase();
  const all = PF2eEquip.legacyList({ type: 'weapon', search: q });
  // 표준 / 마법 = 'magical' 트레잇 기준(레벨 기준은 복합궁 등 비마법 무기를 오분류).
  const magicIds = new Set(PF2eEquip.legacyList({ type: 'weapon', search: q, traits: ['magical'] }).map(i => i.id));
  let items = all.filter(i => weaponBrowseKind === 'magic' ? magicIds.has(i.id) : !magicIds.has(i.id));
  // 카테고리 / 숙련 보유
  if (weaponBrowseCat === 'proficient') {
    items = items.filter(i => parseInt(document.getElementById('prof-weapon-' + (i.catSlug || ''))?.value || 0) >= 2);
  } else if (weaponBrowseCat) {
    items = items.filter(i => i.catSlug === weaponBrowseCat);
  }
  if (opts && !items.length) { opts.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">해당 조건의 무기가 없습니다.</div>'; return; }
  renderOptions(items);
}

function showEquipDetail(item) {
  const detail = document.getElementById('modal-detail');
  if (!detail) return;
  const nameKo = item.name_ko || item.name || '';
  const nameEn = item.name_en || '';
  let infoHtml = '';

  if (item.damage !== undefined) {
    infoHtml = `<div style="margin:12px 0;font-size:13px;line-height:2.2;">
      <div><strong>가격:</strong> ${item.price||'—'}</div>
      <div><strong>피해:</strong> ${item.damage}</div>
      <div><strong>부피:</strong> ${item.bulk==='L'?'L':item.bulk==='—'?'—':item.bulk}</div>
      <div><strong>손:</strong> ${item.hands}</div>
      ${item.range?`<div><strong>사거리:</strong> ${item.range}ft</div>`:''}
      ${item.reload!==null&&item.reload!==undefined?`<div><strong>재장전:</strong> ${item.reload}</div>`:''}
      <div><strong>분류:</strong> ${item.category||''}</div>
      <div><strong>그룹:</strong> ${item.group||''}</div>
    </div>${(item.traits||[]).length?`<div class="modal-detail-tags">${item.traits.map(t=>traitTag(t)).join('')}</div>`:''}`;
  } else if (item.hardness !== undefined) {
    infoHtml = `<div style="margin:12px 0;font-size:13px;line-height:2.2;">
      <div><strong>가격:</strong> ${item.price||'—'}</div>
      <div><strong>AC 보너스:</strong> +${item.ac_bonus}</div>
      <div><strong>경도:</strong> ${item.hardness}</div>
      <div><strong>HP:</strong> ${item.hp} (BT: ${item.bt})</div>
      <div><strong>부피:</strong> ${item.bulk==='L'?'L':item.bulk}</div>
      ${item.speed_penalty?`<div style="color:var(--red-light);"><strong>속도 페널티:</strong> ${item.speed_penalty}</div>`:''}
    </div>`;
  } else if (item.ac_bonus !== undefined) {
    infoHtml = `<div style="margin:12px 0;font-size:13px;line-height:2.2;">
      <div><strong>가격:</strong> ${item.price||'—'}</div>
      <div><strong>AC 보너스:</strong> +${item.ac_bonus}</div>
      ${item.dex_cap!==null?`<div><strong>DEX 상한:</strong> +${item.dex_cap}</div>`:''}
      ${item.check_penalty?`<div style="color:var(--red-light);"><strong>점검 페널티:</strong> ${item.check_penalty}</div>`:''}
      ${item.speed_penalty?`<div style="color:var(--red-light);"><strong>속도 페널티:</strong> ${item.speed_penalty}</div>`:''}
      ${item.strength?`<div><strong>근력 요구:</strong> ${item.strength}</div>`:''}
      <div><strong>부피:</strong> ${item.bulk==='L'?'L':item.bulk==='—'?'—':item.bulk}</div>
      <div><strong>분류:</strong> ${item.category||''}</div>
      <div><strong>그룹:</strong> ${item.group||''}</div>
    </div>${(item.traits||[]).length?`<div class="modal-detail-tags">${item.traits.map(t=>traitTag(t)).join('')}</div>`:''}`;
  } else {
    infoHtml = `<div style="margin:12px 0;font-size:13px;line-height:2.2;">
      <div><strong>가격:</strong> ${item.price||'—'}</div>
      <div><strong>부피:</strong> ${item.bulk==='L'?'L':item.bulk==='—'?'—':item.bulk}</div>
    </div>`;
  }

  // 플레이버/설명 (FVTT desc 또는 레거시 룬 desc). @UUID/@Damage 인라인 태그는 정리.
  let descRaw = item.desc || item._desc || (item._runeData && item._runeData.desc) || '';
  let descHtml = '';
  if (descRaw) {
    if (typeof PF2eData !== 'undefined' && PF2eData.enrichDesc) { try { descRaw = PF2eData.enrichDesc(descRaw); } catch (e) {} }
    const rendered = (typeof resolveDescRefs === 'function') ? resolveDescRefs(descRaw) : descRaw;
    descHtml = `<div class="modal-detail-desc" style="margin-top:10px;font-size:12px;line-height:1.6;border-top:1px solid var(--border);padding-top:10px;">${rendered}</div>`;
  }

  detail.innerHTML = `
    <div class="modal-detail-back" onclick="document.getElementById('modal-body').classList.remove('detail-open')">← 목록으로</div>
    <div class="modal-detail-title">${nameKo}</div>
    <div class="modal-detail-en">${nameEn}</div>
    ${infoHtml}
    ${descHtml}
    <div class="equip-give-buy">
      ${modalType === 'formula-pick'
        ? `<button class="btn-give" onclick="recordFormula('${nameKo.replace(/'/g,"\\'")}')"><pf-icon name=scroll></pf-icon> 제조법 기록</button>`
        : `<label style="display:flex;align-items:center;justify-content:center;gap:4px;font-size:11px;color:var(--text2);margin-bottom:6px;cursor:pointer;"><input type="checkbox" id="equip-broken-check"> 파손 상태로 획득</label>
           <button class="btn-give" onclick="equipBrowseGive()">획득</button>
           <button class="btn-buy" onclick="equipBrowseBuy()">구매</button>`}
    </div>`;
}

// ── Price Parsing & Currency ──

function parsePrice(priceStr) {
  if (!priceStr || priceStr === '—' || priceStr === '-') return 0;
  let totalCp = 0;
  const re = /(\d+)\s*(pp|gp|sp|cp)/gi;
  let m;
  while ((m = re.exec(priceStr)) !== null) {
    const n = parseInt(m[1]);
    const u = m[2].toLowerCase();
    if (u === 'pp') totalCp += n * 1000;
    else if (u === 'gp') totalCp += n * 100;
    else if (u === 'sp') totalCp += n * 10;
    else totalCp += n;
  }
  return totalCp;
}

function getCurrencyTotalCp() {
  const pp = parseInt(document.getElementById('cur-pp')?.value||0);
  const gp = parseInt(document.getElementById('cur-gp')?.value||0);
  const sp = parseInt(document.getElementById('cur-sp')?.value||0);
  const cp = parseInt(document.getElementById('cur-cp')?.value||0);
  return pp*1000 + gp*100 + sp*10 + cp;
}

function deductCurrency(costCp) {
  let total = getCurrencyTotalCp() - costCp;
  if (total < 0) return false;
  // 백금화는 가진 만큼만 둔다 — 금화를 백금화로 바꿔 버리지 않는다(15 gp에서 1 cp를 쓰면 14 gp 9 sp 9 cp).
  const havePp = parseInt(document.getElementById('cur-pp').value) || 0;
  const pp = Math.min(havePp, Math.floor(total/1000)); total -= pp * 1000;
  const gp = Math.floor(total/100); total %= 100;
  const sp = Math.floor(total/10); total %= 10;
  document.getElementById('cur-pp').value = pp;
  document.getElementById('cur-gp').value = gp;
  document.getElementById('cur-sp').value = sp;
  document.getElementById('cur-cp').value = total;
  updateEquipBrowseCurrency();
  save();
  return true;
}

function updateEquipBrowseCurrency() {
  const ids = [['mc-pp','cur-pp'],['mc-gp','cur-gp'],['mc-sp','cur-sp'],['mc-cp','cur-cp']];
  ids.forEach(([modal,main]) => {
    const el = document.getElementById(modal);
    if (el) el.textContent = document.getElementById(main)?.value||0;
  });
}

// ── 재주·클래스가 주는 물건 (계산 코어 ledger.gifts) ──
//   소지품은 플레이어가 정한다. 그래서 자동으로 넣지 않고, 장비 탭 위에 "받을 물건"으로 알려 주고 누르면 넣는다.
//   이미 가진 것과 숨긴 것(state.coreToggles['#gift:<slug>'])은 나오지 않는다.
function renderGiftNotice() {
  const box = document.getElementById('equip-gifts'); if (!box) return;
  let S = null; try { S = (typeof PFBridge !== 'undefined') ? PFBridge.current() : null; } catch (e) { S = null; }
  const gifts = (S && S.ledger && S.ledger.gifts) || [];
  const have = new Set(); (state.equip || []).forEach(e => { const id = e && e._data && e._data.id; if (id) have.add(id); });
  (state.weapons || []).forEach(w => { const id = w && w._dbData && w._dbData.id; if (id) have.add(id); });
  const hid = state.coreToggles || {}, seen = new Set(), rows = [];
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  for (const g of gifts) {
    if (seen.has(g.gift)) continue; seen.add(g.gift);
    if (have.has(g.gift) || hid['#gift:' + g.gift]) continue;
    const it = (typeof PF2eEquip !== 'undefined' && PF2eEquip.getEquipLegacy) ? PF2eEquip.getEquipLegacy(g.gift) : null; if (!it) continue;
    const src = (typeof getFeat === 'function' && getFeat(g.item)) || null;
    const srcName = src ? String(src.name_ko || src.name || g.item).split(' (')[0] : '';
    rows.push(`<div class="gift-row"><span class="gift-n">${esc(it.name_ko || it.name || g.gift)}${srcName ? `<span class="gift-s">${esc(srcName)}</span>` : ''}</span>`
      + `<button onclick="takeGift('${esc(g.gift)}')">소지품에 넣기</button><button onclick="hideGift('${esc(g.gift)}')">숨기기</button></div>`);
  }
  box.innerHTML = rows.length ? `<div class="gift-box"><div class="gift-h">받을 물건 · 재주나 클래스가 주는 물건입니다</div>${rows.join('')}</div>` : '';
}
function takeGift(slug) {
  const item = (typeof PF2eEquip !== 'undefined' && PF2eEquip.getEquipLegacy) ? PF2eEquip.getEquipLegacy(slug) : null; if (!item) return;
  modalSelected = item; _equipGiveMode = null;
  equipBrowseGive();   // 값 치르지 않고 받기(다시 계산·저장 포함)
}
function hideGift(slug) {
  if (!state.coreToggles) state.coreToggles = {};
  state.coreToggles['#gift:' + slug] = true;
  renderGiftNotice(); if (typeof save === 'function') save();
}

function equipBrowseGive() {
  if (!modalSelected) return;
  if (typeof DesktopGear !== 'undefined' && DesktopGear.receiveKit(modalSelected)) return;
  const item = modalSelected;
  const bulk = typeof item.bulk==='number'?item.bulk:(item.bulk==='L'?0.1:0);
  let type = null;
  if (item.damage !== undefined) type = 'weapon';
  else if (item.hardness !== undefined) type = 'shield';
  else if (item.ac_bonus !== undefined) type = 'armor';

  const isBroken = document.getElementById('equip-broken-check')?.checked || false;

  // 룬 아이템 감지
  if (item.runeType) {
    // _data = 룬의 BASE 카탈로그 원본(설명 포함) 저장 → 획득 후 정보 카드가 "DB에 정보 없음" 대신 설명 표시.
    addEquip({name: item.name_ko, qty:1, bulk, _isRune: true, _data: item, _runeData: {attachTo: item.attachTo, runeType: item.runeType, runeValue: item.runeValue, damage: item.runeDamage||null, persistent: item.runePersistent||null, resist: item.runeResist||null, note: item.runeNote||''}, _attachedTo: null, _broken: isBroken});
  } else {
    const invCat = item.invCat || null;
    // _data는 무기/갑옷/방패뿐 아니라 일반 장비(포션·소비품·보물 등)에도 저장 — 추가 후 정보 카드(_infoResolveItem)가 BASE 항목 설명을 해소하도록(미저장 시 "DB에 정보 없음").
    addEquip({name: item.name_ko, qty:1, bulk, _type: type, _data: item, _invCat: invCat, _broken: isBroken});
    // 방어 탭 「변경」에서 온 경우: 추가 즉시 착용/장착(단일 갑옷·방패 모델)
    // ⚠ 변경 = 교체. 기존 갑옷/방패를 removeEquip으로 제거해 누적 방지(부착 룬·인덱스도 removeEquip이 정리).
    if (_equipGiveMode === 'wear-armor' && type === 'armor') {
      const added = state.equip[state.equip.length - 1];
      for (let k = state.equip.length - 1; k >= 0; k--) {
        if (state.equip[k] !== added && state.equip[k]._type === 'armor') removeEquip(k);
      }
      const nidx = state.equip.indexOf(added);
      if (nidx >= 0) { state.equip[nidx]._holdMode = 'worn'; state.equip[nidx]._equipped = true; }
      if (typeof _wearArmor === 'function') _wearArmor(item);
    } else if (_equipGiveMode === 'equip-shield' && type === 'shield') {
      const added = state.equip[state.equip.length - 1];
      for (let k = state.equip.length - 1; k >= 0; k--) {
        if (state.equip[k] !== added && state.equip[k]._type === 'shield') removeEquip(k);
      }
      const nidx = state.equip.indexOf(added);
      if (nidx >= 0) { state.equip[nidx]._holdMode = 'held'; state.equip[nidx]._equipped = true; }
      if (typeof _equipShield === 'function') _equipShield(item);
    }
  }
  _equipGiveMode = null;
  recalcAll();
  save();
  closeModal();
}

function equipBrowseBuy() {
  if (!modalSelected) return;
  if (document.getElementById('modal-overlay')?.classList.contains('pc-gear-picker') && isOverloaded()) {
    alert('소지 한계를 초과해 구매할 수 없습니다.');
    return;
  }
  const item = modalSelected;
  const costCp = parsePrice(item.price);
  if (!costCp) { equipBrowseGive(); return; }
  if (getCurrencyTotalCp() < costCp) { alert(`소지금이 부족합니다!\n필요: ${item.price}\n보유: ${Math.floor(getCurrencyTotalCp()/100)}gp ${Math.floor((getCurrencyTotalCp()%100)/10)}sp ${getCurrencyTotalCp()%10}cp`); return; }
  deductCurrency(costCp);
  equipBrowseGive();
}

// ═══════════════════════════════════════════════
//  CUSTOM EQUIPMENT (커스텀 장비)
// ═══════════════════════════════════════════════

let _customEquipType = 'gear'; // 현재 선택된 커스텀 타입
let _customTraits = []; // 커스텀 장비 선택된 특성 목록

function _hideCustomEquipForm() {
  const container = document.getElementById('custom-equip-form');
  if (container) container.style.display = 'none';
  const body = document.getElementById('modal-body');
  if (!body) return;
  const list = body.querySelector('#modal-overlay .modal-list');
  const detail = body.querySelector('.modal-detail');
  if (list) list.style.display = '';
  if (detail) detail.style.display = '';
}

// 카테고리별 커스텀 아이템 생성 — 별도 오버레이 모달
let _customInvCat = null;

function openCustomCreateModal(createType, catId) {
  const typeMap = {'weapon-shield':'weapon', 'armor':'armor', 'gear':'gear', 'consumable':'gear', 'ammo':'gear', 'treasure':'gear'};
  _customEquipType = typeMap[catId] || createType || 'gear';
  _customInvCat = catId;
  _customTraits = [];

  // 기존 오버레이가 있으면 제거
  document.getElementById('custom-create-overlay')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'custom-create-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);z-index:10000;display:flex;align-items:center;justify-content:center;';

  const panel = document.createElement('div');
  panel.style.cssText = 'background:var(--bg2);border:2px solid var(--accent);border-radius:10px;width:90%;max-width:400px;max-height:85vh;overflow-y:auto;padding:16px;';
  overlay.appendChild(panel);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeCustomCreateModal(); });

  const s = 'width:100%;padding:8px 10px;font-size:13px;background:var(--bg3);color:var(--text);border:1px solid var(--border);border-radius:4px;outline:none;box-sizing:border-box;';
  const catLabel = INV_CATEGORIES.find(c => c.id === catId)?.label || '아이템';

  // 타입 버튼
  let typeBtns = '';
  if (catId === 'weapon-shield') {
    typeBtns = `
      <button onclick="_setCustomType('weapon')" class="custom-type-btn${_customEquipType==='weapon'?' active':''}" style="flex:1;padding:8px 4px;font-size:12px;border-radius:4px;cursor:pointer;border:1px solid var(--border);background:${_customEquipType==='weapon'?'var(--accent)':'var(--bg3)'};color:${_customEquipType==='weapon'?'var(--bg)':'var(--text)'};">무기</button>
      <button onclick="_setCustomType('shield')" class="custom-type-btn${_customEquipType==='shield'?' active':''}" style="flex:1;padding:8px 4px;font-size:12px;border-radius:4px;cursor:pointer;border:1px solid var(--border);background:${_customEquipType==='shield'?'var(--accent)':'var(--bg3)'};color:${_customEquipType==='shield'?'var(--bg)':'var(--text)'};">방패</button>`;
  } else if (catId === 'armor') {
    typeBtns = `<button class="custom-type-btn active" style="flex:1;padding:8px 4px;font-size:12px;border-radius:4px;cursor:pointer;border:1px solid var(--border);background:var(--accent);color:var(--bg);">방어구</button>`;
  } else {
    typeBtns = `<button class="custom-type-btn active" style="flex:1;padding:8px 4px;font-size:12px;border-radius:4px;cursor:pointer;border:1px solid var(--border);background:var(--accent);color:var(--bg);">장비</button>`;
  }

  panel.innerHTML = `
    <div style="font-size:14px;font-weight:700;color:var(--accent);margin-bottom:12px;">${catLabel} 추가</div>
    <div style="display:flex;gap:6px;margin-bottom:12px;" id="custom-type-btns">${typeBtns}</div>
    <div style="margin-bottom:8px;">
      <div style="font-size:11px;color:var(--text2);margin-bottom:2px;">이름 *</div>
      <input id="ce-name" type="text" placeholder="아이템 이름" style="${s}">
    </div>
    <div style="display:flex;gap:8px;margin-bottom:8px;">
      <div style="flex:1;">
        <div style="font-size:11px;color:var(--text2);margin-bottom:2px;">부피</div>
        ${_chipSel(`<select id="ce-bulk" style="${s}">
          <option value="0">\u2014 (없음)</option><option value="L">L (가벼움)</option>
          <option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option>
        </select>`)}
      </div>
      <div style="flex:1;">
        <div style="font-size:11px;color:var(--text2);margin-bottom:2px;">가격</div>
        <input id="ce-price" type="text" placeholder="예: 5gp" style="${s}">
      </div>
    </div>
    <div id="ce-type-fields"></div>
    <div style="margin-bottom:12px;">
      <div style="font-size:11px;color:var(--text2);margin-bottom:2px;">설명</div>
      <textarea id="ce-desc" rows="2" placeholder="특수 효과나 설명" style="${s}resize:vertical;"></textarea>
    </div>
    <div style="display:flex;gap:8px;">
      <button onclick="_addCustomEquip()" style="flex:1;padding:10px;background:var(--accent);color:var(--bg);border:none;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;">추가</button>
      <button onclick="closeCustomCreateModal()" style="flex:1;padding:10px;background:var(--bg4);color:var(--text2);border:1px solid var(--border);border-radius:6px;font-size:13px;cursor:pointer;">취소</button>
    </div>`;

  document.body.appendChild(overlay);
  _updateCustomTypeFields();
}

function closeCustomCreateModal() {
  document.getElementById('custom-create-overlay')?.remove();
}

function _renderCustomEquipForm() {
  if (!_customEquipType) _customEquipType = 'gear';
  const body = document.getElementById('modal-body');
  if (!body) return;

  // modal-list, modal-detail 숨기기
  const list = body.querySelector('#modal-overlay .modal-list');
  const detail = body.querySelector('.modal-detail');
  if (list) list.style.display = 'none';
  if (detail) detail.style.display = 'none';

  // 커스텀 폼 컨테이너 생성 (이미 있으면 재사용)
  let container = document.getElementById('custom-equip-form');
  if (!container) {
    container = document.createElement('div');
    container.id = 'custom-equip-form';
    container.style.cssText = 'flex:1;overflow-y:auto;';
    body.appendChild(container);
  }
  container.style.display = '';

  const s = 'width:100%;padding:8px 10px;font-size:13px;background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:4px;outline:none;box-sizing:border-box;';
  container.innerHTML = `
    <div style="padding:12px;overflow-y:auto;flex:1;">
      <div style="font-size:13px;font-weight:600;color:var(--accent);margin-bottom:10px;">커스텀 아이템 추가</div>

      <!-- 타입 선택 -->
      <div style="display:flex;gap:6px;margin-bottom:12px;" id="custom-type-btns">
        ${_customInvCat==='weapon-shield' ? `
          <button onclick="_setCustomType('weapon')" class="custom-type-btn${_customEquipType==='weapon'?' active':''}" style="flex:1;padding:8px 4px;font-size:12px;border-radius:4px;cursor:pointer;border:1px solid var(--border);background:${_customEquipType==='weapon'?'var(--accent)':'var(--bg3)'};color:${_customEquipType==='weapon'?'var(--bg)':'var(--text)'};">무기</button>
          <button onclick="_setCustomType('shield')" class="custom-type-btn${_customEquipType==='shield'?' active':''}" style="flex:1;padding:8px 4px;font-size:12px;border-radius:4px;cursor:pointer;border:1px solid var(--border);background:${_customEquipType==='shield'?'var(--accent)':'var(--bg3)'};color:${_customEquipType==='shield'?'var(--bg)':'var(--text)'};">방패</button>
        ` : _customInvCat==='armor' ? `
          <button onclick="_setCustomType('armor')" class="custom-type-btn active" style="flex:1;padding:8px 4px;font-size:12px;border-radius:4px;cursor:pointer;border:1px solid var(--border);background:var(--accent);color:var(--bg);">방어구</button>
        ` : `
          <button onclick="_setCustomType('gear')" class="custom-type-btn active" style="flex:1;padding:8px 4px;font-size:12px;border-radius:4px;cursor:pointer;border:1px solid var(--border);background:var(--accent);color:var(--bg);">장비</button>
        `}
      </div>

      <!-- 공통 필드 -->
      <div style="margin-bottom:8px;">
        <div style="font-size:11px;color:var(--text2);margin-bottom:2px;">이름 *</div>
        <input id="ce-name" type="text" placeholder="아이템 이름" style="${s}">
      </div>
      <div style="display:flex;gap:8px;margin-bottom:8px;">
        <div style="flex:1;">
          <div style="font-size:11px;color:var(--text2);margin-bottom:2px;">부피</div>
          ${_chipSel(`<select id="ce-bulk" style="${s}">
            <option value="0">— (없음)</option>
            <option value="L">L (가벼움)</option>
            <option value="1">1</option><option value="2">2</option><option value="3">3</option>
            <option value="4">4</option><option value="5">5</option>
          </select>`)}
        </div>
        <div style="flex:1;">
          <div style="font-size:11px;color:var(--text2);margin-bottom:2px;">가격</div>
          <input id="ce-price" type="text" placeholder="예: 5gp" style="${s}">
        </div>
      </div>

      <!-- 타입별 추가 필드 -->
      <div id="ce-type-fields"></div>

      <!-- 설명 -->
      <div style="margin-bottom:12px;">
        <div style="font-size:11px;color:var(--text2);margin-bottom:2px;">설명 / 특수 능력</div>
        <textarea id="ce-desc" rows="3" placeholder="아이템의 특수 효과나 설명" style="${s}resize:vertical;"></textarea>
      </div>

      <!-- 추가 버튼 -->
      <button onclick="_addCustomEquip()" style="width:100%;padding:12px;background:var(--accent);color:var(--bg);border:none;border-radius:6px;font-size:14px;font-weight:600;cursor:pointer;">아이템 추가</button>
    </div>`;

  _updateCustomTypeFields();
}

function _setCustomType(type) {
  _customEquipType = type;
  _customTraits = [];
  document.querySelectorAll('#custom-type-btns .custom-type-btn').forEach(b => {
    b.style.background = 'var(--bg3)';
    b.style.color = 'var(--text)';
  });
  const idx = {gear:0, weapon:1, armor:2, shield:3}[type] || 0;
  const btns = document.querySelectorAll('#custom-type-btns .custom-type-btn');
  if (btns[idx]) { btns[idx].style.background = 'var(--accent)'; btns[idx].style.color = 'var(--bg)'; }
  _updateCustomTypeFields();
}

// 특성 드롭다운 옵션 = TRAIT_DB(배열, v526~) 순회. Object.keys(배열)이 인덱스만 뱉던 버그 대체.
function _traitOptionsHtml() {
  if (typeof TRAIT_DB === 'undefined' || !Array.isArray(TRAIT_DB)) return '';
  const seen = new Set(), names = [];
  for (const t of TRAIT_DB) {
    const n = (t && (t.name_ko || t.id)) || '';
    if (!n || seen.has(n)) continue;
    seen.add(n); names.push(n);
  }
  names.sort((a, b) => a.localeCompare(b, 'ko'));
  return names.map(n => `<option value="${n}">${n}</option>`).join('');
}
function _addCustomTrait() {
  const sel = document.getElementById('ce-trait-select');
  if (!sel || !sel.value) return;
  const t = sel.value;
  if (!_customTraits.includes(t)) {
    _customTraits.push(t);
    _renderCustomTraitTags();
  }
  sel.value = '';
}

function _removeCustomTrait(idx) {
  _customTraits.splice(idx, 1);
  _renderCustomTraitTags();
}

function _renderCustomTraitTags() {
  const container = document.getElementById('ce-traits-tags');
  if (!container) return;
  container.innerHTML = _customTraits.map((t, i) =>
    `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 8px;background:var(--bg4);border:1px solid var(--border);border-radius:12px;font-size:11px;color:var(--text1);">${t}<span onclick="_removeCustomTrait(${i})" style="cursor:pointer;color:var(--text2);font-size:13px;line-height:1;">&times;</span></span>`
  ).join('');
}

function _updateCustomTypeFields() {
  const c = document.getElementById('ce-type-fields');
  if (!c) return;
  const s = 'width:100%;padding:8px 10px;font-size:13px;background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:4px;outline:none;box-sizing:border-box;';
  const half = 'flex:1;min-width:0;';

  if (_customEquipType === 'weapon') {
    c.innerHTML = `
      <div style="border:1px solid var(--border);border-radius:6px;padding:10px;margin-bottom:8px;background:var(--bg3);">
        <div style="font-size:11px;font-weight:600;color:var(--accent);margin-bottom:8px;">무기 속성</div>
        <div style="display:flex;gap:8px;margin-bottom:6px;">
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">피해</div>
            <input id="ce-damage" type="text" placeholder="예: 1d8 S" style="${s}">
          </div>
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">손</div>
            ${_chipSel(`<select id="ce-hands" style="${s}">
              <option value="1">한손</option><option value="2">양손</option><option value="1+">한손+</option>
            </select>`)}
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:6px;">
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">사거리 (ft)</div>
            <input id="ce-range" type="number" placeholder="근접은 비워두세요" style="${s}">
          </div>
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">재장전</div>
            ${_chipSel(`<select id="ce-reload" style="${s}">
              <option value="">없음</option><option value="0">0</option><option value="1">1</option><option value="2">2</option>
            </select>`)}
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">분류</div>
            ${_chipSel(`<select id="ce-category" style="${s}">
              <option value="단순 근접">단순 근접</option><option value="단순 원거리">단순 원거리</option>
              <option value="군용 근접">군용 근접</option><option value="군용 원거리">군용 원거리</option>
              <option value="고급 근접">고급 근접</option><option value="고급 원거리">고급 원거리</option>
              <option value="비무장">비무장</option>
            </select>`)}
          </div>
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">그룹</div>
            <input id="ce-group" type="text" placeholder="예: 칼" style="${s}">
          </div>
        </div>
        <div style="margin-top:6px;">
          <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">특성</div>
          <div style="display:flex;gap:4px;margin-bottom:4px;">
            ${_chipSel(`<select id="ce-trait-select" onchange="_addCustomTrait()"><option value="">— 특성 선택 —</option>${_traitOptionsHtml()}</select>`, { icon: '＋ 특성 추가' })}
          </div>
          <div id="ce-traits-tags" style="display:flex;flex-wrap:wrap;gap:4px;"></div>
        </div>
      </div>`;
  } else if (_customEquipType === 'armor') {
    c.innerHTML = `
      <div style="border:1px solid var(--border);border-radius:6px;padding:10px;margin-bottom:8px;background:var(--bg3);">
        <div style="font-size:11px;font-weight:600;color:var(--accent);margin-bottom:8px;">방어구 속성</div>
        <div style="display:flex;gap:8px;margin-bottom:6px;">
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">AC 보너스</div>
            <input id="ce-ac" type="number" value="0" style="${s}">
          </div>
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">DEX 상한</div>
            <input id="ce-dex" type="number" placeholder="없으면 비움" style="${s}">
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:6px;">
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">점검 페널티</div>
            <input id="ce-check" type="number" value="0" style="${s}">
          </div>
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">속도 페널티</div>
            <input id="ce-speed" type="number" value="0" style="${s}">
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:6px;">
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">근력 요구</div>
            <input id="ce-str" type="number" value="0" style="${s}">
          </div>
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">분류</div>
            ${_chipSel(`<select id="ce-category" style="${s}">
              <option value="경갑">경갑</option><option value="평갑">평갑</option><option value="중갑">중갑</option>
            </select>`)}
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">그룹</div>
            <input id="ce-group" type="text" placeholder="예: 가죽" style="${s}">
          </div>
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">특성</div>
            ${_chipSel(`<select id="ce-trait-select" onchange="_addCustomTrait()"><option value="">— 선택 —</option>${_traitOptionsHtml()}</select>`, { icon: '＋ 특성 추가' })}
          </div>
        </div>
        <div id="ce-traits-tags" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;"></div>
      </div>`;
  } else if (_customEquipType === 'shield') {
    c.innerHTML = `
      <div style="border:1px solid var(--border);border-radius:6px;padding:10px;margin-bottom:8px;background:var(--bg3);">
        <div style="font-size:11px;font-weight:600;color:var(--accent);margin-bottom:8px;">방패 속성</div>
        <div style="display:flex;gap:8px;margin-bottom:6px;">
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">AC 보너스</div>
            <input id="ce-ac" type="number" value="2" style="${s}">
          </div>
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">속도 페널티</div>
            <input id="ce-speed" type="number" value="0" style="${s}">
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">경도</div>
            <input id="ce-hardness" type="number" value="5" style="${s}">
          </div>
          <div style="${half}">
            <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">HP / BT</div>
            <div style="display:flex;gap:4px;">
              <input id="ce-hp" type="number" value="20" placeholder="HP" style="${s}">
              <input id="ce-bt" type="number" value="10" placeholder="BT" style="${s}">
            </div>
          </div>
        </div>
      </div>`;
  } else {
    c.innerHTML = ''; // 장비(gear)는 추가 필드 없음
  }
}

function _addCustomEquip() {
  const name = (document.getElementById('ce-name')?.value || '').trim();
  if (!name) { alert('이름을 입력하세요.'); return; }

  const bulkVal = document.getElementById('ce-bulk')?.value || '0';
  const bulk = bulkVal === 'L' ? 0.1 : parseInt(bulkVal) || 0;
  const price = (document.getElementById('ce-price')?.value || '').trim() || '—';
  const desc = (document.getElementById('ce-desc')?.value || '').trim();

  if (_customEquipType === 'weapon') {
    const damage = (document.getElementById('ce-damage')?.value || '').trim() || '1d4';
    const hands = document.getElementById('ce-hands')?.value || '1';
    const range = parseInt(document.getElementById('ce-range')?.value) || null;
    const reload = document.getElementById('ce-reload')?.value;
    const category = document.getElementById('ce-category')?.value || '단순 근접';
    const group = (document.getElementById('ce-group')?.value || '').trim() || '';
    const traits = [..._customTraits];

    const data = {
      name_ko: name, name_en: '', category, price, damage, bulk: bulkVal === 'L' ? 'L' : bulk,
      hands, range, reload: reload ? parseInt(reload) : null, group, traits, _custom: true
    };
    if (desc) data.desc = desc;
    addEquip({name, qty:1, bulk, _type:'weapon', _data: data, _invCat: _customInvCat || null});

  } else if (_customEquipType === 'armor') {
    const ac_bonus = parseInt(document.getElementById('ce-ac')?.value) || 0;
    const dex_cap = document.getElementById('ce-dex')?.value !== '' ? parseInt(document.getElementById('ce-dex')?.value) : null;
    const check_penalty = parseInt(document.getElementById('ce-check')?.value) || 0;
    const speed_penalty = parseInt(document.getElementById('ce-speed')?.value) || 0;
    const strength = parseInt(document.getElementById('ce-str')?.value) || 0;
    const category = document.getElementById('ce-category')?.value || '경갑';
    const group = (document.getElementById('ce-group')?.value || '').trim() || '';
    const traits = [..._customTraits];

    const data = {
      name_ko: name, name_en: '', category, price, ac_bonus, dex_cap, check_penalty, speed_penalty,
      strength, bulk: bulkVal === 'L' ? 'L' : bulk, group, traits, _custom: true
    };
    if (desc) data.desc = desc;
    addEquip({name, qty:1, bulk, _type:'armor', _data: data});

  } else if (_customEquipType === 'shield') {
    const ac_bonus = parseInt(document.getElementById('ce-ac')?.value) || 2;
    const speed_penalty = parseInt(document.getElementById('ce-speed')?.value) || 0;
    const hardness = parseInt(document.getElementById('ce-hardness')?.value) || 5;
    const hp = parseInt(document.getElementById('ce-hp')?.value) || 20;
    const bt = parseInt(document.getElementById('ce-bt')?.value) || 10;

    const data = {
      name_ko: name, name_en: '', price, ac_bonus, speed_penalty,
      bulk: bulkVal === 'L' ? 'L' : bulk, hardness, hp, bt, _custom: true
    };
    if (desc) data.desc = desc;
    addEquip({name, qty:1, bulk, _type:'shield', _data: data});

  } else {
    // 일반 장비
    const entry = {name, qty:1, bulk};
    if (_customInvCat && window.innerWidth > 900) entry._invCat = _customInvCat;
    if (desc) entry._desc = desc;
    addEquip(entry);
  }

  recalcAll();
  save();
  closeCustomCreateModal();
}

// ═══════════════════════════════════════════════
//  PETS (반려동물)
// ═══════════════════════════════════════════════

const BARDING_DB = [
  {name:'없음', ac:0, dex:99, check:0, speed:0, bulk:0, category:'없음'},
  {name:'패딩 마갑', ac:1, dex:5, check:-1, speed:0, bulk:2, category:'경갑'},
  {name:'가죽 마갑', ac:2, dex:4, check:-2, speed:-5, bulk:2, category:'경갑'},
  {name:'사슬 마갑', ac:3, dex:3, check:-2, speed:-5, bulk:3, category:'경갑'},
  {name:'합성 마갑', ac:4, dex:2, check:-3, speed:-10, bulk:4, category:'중갑'},
  {name:'반판 마갑', ac:5, dex:1, check:-3, speed:-10, bulk:4, category:'중갑'},
];

// 동물 동료(Animal Companion) 정본 스탯블록 = data/derived/companions.json 단일소스(DataManager 편집 가능, 하드코딩 폐기).
//   id=저장 키(불변, companionId로 저장) → 이관해도 저장 캐릭터 호환. 아래 로더가 채움(픽커는 사용자 액션으로 열려 로드 후 접근).
let COMPANION_DB = [];
function _loadCompanions() {
  if (COMPANION_DB.length) return;
  fetch('data/derived/companions.json?v=0.361').then(r => r.ok ? r.json() : null).then(j => {
    if (j && Array.isArray(j.rows)) COMPANION_DB = j.rows;
  }).catch(() => {});
}
// 상태이상 카탈로그(파생 단일소스) 선로딩. 표시·조회용 → 로드 후 이미 그려진 상태이상 그리드 소급 재렌더(buildConditions).
function _loadConditions() {
  if (typeof CONDITIONS_DATA !== 'undefined' && CONDITIONS_DATA.length) return;
  fetch('data/derived/conditions.json?v=0.361').then(r => r.ok ? r.json() : null).then(j => {
    if (j && Array.isArray(j.rows)) {
      CONDITIONS_DATA = j.rows;
      try { if (typeof buildConditions === 'function' && document.getElementById('conditions-grid')) buildConditions(); } catch (e) {}
    }
  }).catch(() => {});
}

function addPet() {
  if (!state.pets) state.pets = [];
  // 동물 동료 선택 모달
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'pet-add';
  document.getElementById('modal-title').textContent = '동료 추가';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) { searchEl.style.display = ''; searchEl.value = ''; }
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = 'none';
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.display = ''; listEl.style.width = ''; listEl.style.borderRight = ''; }
  const detail = document.getElementById('modal-detail');
  if (detail) { detail.style.display = ''; detail.innerHTML = '<div class="modal-detail-empty">동물을 선택하면 상세 정보가 표시됩니다.</div>'; }

  const container = document.getElementById('modal-options');
  container.innerHTML = '';

  // 커스텀 옵션
  const customRow = document.createElement('div');
  customRow.className = 'opt-row';
  customRow.style.cursor = 'pointer';
  customRow.innerHTML = '<div class="opt-row-icon"><pf-icon name=quill></pf-icon></div><span class="opt-row-name">직접 입력 (커스텀)</span>';
  customRow.onclick = () => {
    closeModal();
    const name = prompt('동료 이름:');
    if (!name) return;
    state.pets.push({name, type:'커스텀', hp:{cur:0,max:0}, ac:10, speed:25, size:'소형',
      str:0,dex:0,con:0,int:-4,wis:0,cha:0, fort:0,ref:0,will:0,perc:0, senses:'', attacks:[], notes:''});
    renderPets(); save();
  };
  container.appendChild(customRow);

  // 동물 동료 목록
  const header = document.createElement('div');
  header.className = 'opt-section-header';
  header.textContent = '동물 동료 Animal Companions';
  container.appendChild(header);

  COMPANION_DB.forEach(c => {
    const row = document.createElement('div');
    row.className = 'opt-row';
    row.style.cursor = 'pointer';
    row.innerHTML = `
      <div class="opt-row-icon"><pf-icon name=paw></pf-icon></div>
      <div style="flex:1;">
        <div class="opt-row-name">${c.name_ko} <span style="color:var(--text2);font-size:10px;">${c.name_en}</span></div>
        <div style="font-size:10px;color:var(--text2);">${c.size} | 속도 ${c.speed}피트 | HP ${c.hp}/Lv</div>
      </div>`;
    row.addEventListener('click', () => {
      container.querySelectorAll('.opt-row').forEach(r => r.classList.remove('selected'));
      row.classList.add('selected');
      if (detail && window.innerWidth > 900) {
        const speedStr = [c.speed + '피트', ...Object.entries(c.speeds||{}).map(([k,v])=>({climb:'등반',swim:'수영',fly:'비행',burrow:'굴착'}[k]||k)+' '+v+'피트')].join(', ');
        detail.innerHTML = `
          <div class="modal-detail-title">${c.name_ko}</div>
          <div class="modal-detail-en">${c.name_en}</div>
          <div class="modal-detail-desc" style="margin-top:10px;">
            <strong>크기:</strong> ${c.size}<br>
            <strong>HP:</strong> ${c.hp} + (6+CON)×레벨<br>
            <strong>속도:</strong> ${speedStr}<br>
            <strong>감각:</strong> ${c.senses}<br>
            <strong>기술:</strong> ${c.skill}<br>
            <strong>능력치:</strong> 근${c.str>=0?'+':''}${c.str} 민${c.dex>=0?'+':''}${c.dex} 건${c.con>=0?'+':''}${c.con} 지${c.int>=0?'+':''}${c.int} 혜${c.wis>=0?'+':''}${c.wis} 매${c.cha>=0?'+':''}${c.cha}<br><br>
            <strong>공격:</strong><br>
            ${c.attacks.map(a => `• ${a.name} — ${a.dmg}${a.traits.length ? ' ('+a.traits.join(', ')+')' : ''}`).join('<br>')}
          </div>
          <button onclick="createCompanionPet('${c.id}')" style="width:100%;margin-top:12px;padding:10px;background:var(--accent);color:#000;border:none;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;">추가</button>`;
      }
    });
    container.appendChild(row);
  });
}

function createCompanionPet(compId) {
  const c = COMPANION_DB.find(x => x.id === compId);
  if (!c) return;
  const name = prompt(c.name_ko + '의 이름:', c.name_ko);
  if (!name) return;
  const lv = getLevel();
  const hpMax = c.hp + (6 + c.con) * lv;
  // AC = 10 + DEX + 숙련(trained=2) + 레벨
  const ac = 10 + Math.min(c.dex, 99) + 2 + lv;
  // 내성/지각 = 속성 + 숙련(trained=2) + 레벨
  const profBonus = 2 + lv;
  state.pets.push({
    name, type: c.name_ko, companionId: c.id,
    hp: {cur: hpMax, max: hpMax},
    ac: ac, speed: c.speed, size: c.size,
    str: c.str, dex: c.dex, con: c.con, int: c.int, wis: c.wis, cha: c.cha,
    fort: c.con + profBonus, ref: c.dex + profBonus, will: c.wis + profBonus,
    perc: c.wis + profBonus,
    senses: c.senses,
    attacks: c.attacks.map(a => ({name: a.name, hit: '+' + (Math.max(c.str, c.dex) + profBonus), dmg: a.dmg})),
    speeds: c.speeds || {},
    skill: c.skill,
    notes: '',
    mount: c.mount || false,
  });
  renderPets(); save(); closeModal();
}

function removePet(i) {
  if (!confirm(state.pets[i].name + '을(를) 제거하시겠습니까?')) return;
  state.pets.splice(i,1);
  renderPets();
  save();
}

function editPet(i) {
  const p = state.pets[i];
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'pet-edit';
  document.getElementById('modal-title').textContent = p.name + ' 편집';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = 'none';
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = 'none';
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) listEl.style.display = '';
  const detail = document.getElementById('modal-detail');
  if (detail) detail.innerHTML = '';

  const is = 'width:50px;background:var(--bg3);border:1px solid var(--border2);color:var(--text);padding:4px;border-radius:4px;font-size:13px;text-align:center;';
  const container = document.getElementById('modal-options');
  container.innerHTML = `<div style="padding:12px;font-size:12px;">
    <div style="display:flex;gap:6px;margin-bottom:8px;">
      <div style="flex:1;"><label style="font-size:9px;color:var(--text2);">이름</label><input id="pe-name" value="${p.name}" style="width:100%;${is}"></div>
      <div><label style="font-size:9px;color:var(--text2);">유형</label><input id="pe-type" value="${p.type||''}" style="width:80px;${is}"></div>
    </div>
    <div style="display:flex;gap:6px;margin-bottom:8px;">
      <div><label style="font-size:9px;color:var(--text2);">AC</label><input id="pe-ac" type="number" value="${p.ac}" style="${is}"></div>
      <div><label style="font-size:9px;color:var(--text2);">HP 최대</label><input id="pe-hpmax" type="number" value="${p.hp.max}" style="${is}"></div>
      <div><label style="font-size:9px;color:var(--text2);">이동</label><input id="pe-speed" type="number" value="${p.speed}" style="${is}"></div>
      <div><label style="font-size:9px;color:var(--text2);">크기</label><input id="pe-size" value="${p.size||'소형'}" style="width:50px;${is}"></div>
    </div>
    <div style="font-size:10px;color:var(--accent);margin-bottom:4px;">능력치 수정치</div>
    <div style="display:flex;gap:4px;margin-bottom:8px;">
      ${['str','dex','con','int','wis','cha'].map(a => `<div style="text-align:center;"><div style="font-size:8px;color:var(--text2);">${a.toUpperCase()}</div><input id="pe-${a}" type="number" value="${p[a]||0}" style="width:36px;${is}"></div>`).join('')}
    </div>
    <div style="font-size:10px;color:var(--accent);margin-bottom:4px;">내성/지각</div>
    <div style="display:flex;gap:4px;margin-bottom:8px;">
      ${[['fort','인내'],['ref','반사'],['will','의지'],['perc','지각']].map(([k,l]) => `<div style="text-align:center;"><div style="font-size:8px;color:var(--text2);">${l}</div><input id="pe-${k}" type="number" value="${p[k]||0}" style="width:42px;${is}"></div>`).join('')}
    </div>
    <div style="margin-bottom:8px;"><label style="font-size:9px;color:var(--text2);">감각</label><input id="pe-senses" value="${p.senses||''}" style="width:100%;${is}"></div>
    <div style="margin-bottom:8px;">
      <label style="font-size:9px;color:var(--text2);">공격 (줄마다: 이름,명중,피해)</label>
      <textarea id="pe-attacks" style="width:100%;min-height:50px;${is};text-align:left;">${(p.attacks||[]).map(a=>a.name+','+a.hit+','+a.dmg).join('\n')}</textarea>
    </div>
    <div style="margin-bottom:8px;"><label style="font-size:9px;color:var(--text2);">메모</label><textarea id="pe-notes" style="width:100%;min-height:40px;${is};text-align:left;">${p.notes||''}</textarea></div>
    <button onclick="applyPetEdit(${i})" style="width:100%;padding:10px;background:var(--accent);color:#000;border:none;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;">저장</button>
  </div>`;
}

function applyPetEdit(i) {
  const p = state.pets[i];
  p.name = document.getElementById('pe-name').value || p.name;
  p.type = document.getElementById('pe-type').value;
  p.ac = parseInt(document.getElementById('pe-ac').value)||10;
  p.hp.max = parseInt(document.getElementById('pe-hpmax').value)||0;
  if (p.hp.cur > p.hp.max) p.hp.cur = p.hp.max;
  if (p.hp.cur === 0 && p.hp.max > 0) p.hp.cur = p.hp.max;
  p.speed = parseInt(document.getElementById('pe-speed').value)||25;
  p.size = document.getElementById('pe-size').value || '소형';
  ['str','dex','con','int','wis','cha'].forEach(a => { p[a] = parseInt(document.getElementById('pe-'+a).value)||0; });
  ['fort','ref','will','perc'].forEach(k => { p[k] = parseInt(document.getElementById('pe-'+k).value)||0; });
  p.senses = document.getElementById('pe-senses').value;
  p.notes = document.getElementById('pe-notes').value;
  p.attacks = (document.getElementById('pe-attacks').value||'').split('\n').filter(l=>l.trim()).map(l => {
    const [name,hit,dmg] = l.split(',').map(s=>s.trim());
    return {name:name||'공격',hit:hit||'+0',dmg:dmg||'1d4'};
  });
  renderPets();
  save();
  closeModal();
}

function openPetHpModal(i) {
  const p = state.pets[i];
  const cur = p.hp.cur || 0;
  const max = p.hp.max || 0;
  const temp = p.hp.temp || 0;

  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'pet-hp';
  document.getElementById('modal-title').textContent = p.name + ' HP';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = 'none';
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = 'none';
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.display = ''; listEl.style.width = '100%'; listEl.style.borderRight = 'none'; }
  const detail = document.getElementById('modal-detail');
  if (detail) detail.style.display = 'none';
  const modalEl = document.querySelector('#modal-overlay .modal');
  if (modalEl && window.innerWidth > 900) { modalEl.style.maxWidth = '420px'; modalEl.style.height = 'auto'; }

  const inputStyle = 'flex:1;background:var(--bg3);border:1px solid var(--border2);color:var(--text);padding:8px;border-radius:4px;font-size:14px;text-align:center;';
  const container = document.getElementById('modal-options');
  container.innerHTML = `<div style="padding:16px;">
    <div style="text-align:center;margin-bottom:16px;">
      <div style="font-size:12px;color:var(--text2);">현재 HP</div>
      <div style="font-size:28px;font-weight:700;color:var(--text);">${cur} <span style="color:var(--text2);font-size:16px;">/ ${max}</span></div>
      ${temp > 0 ? '<div style="font-size:12px;color:#999;">임시 HP: +' + temp + '</div>' : ''}
    </div>
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div style="border:1px solid var(--border);border-radius:6px;padding:12px;">
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;"><pf-icon name=heart></pf-icon> 회복</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="pet-hp-heal" min="0" value="0" onkeydown="if(event.key==='Enter')applyPetHp(${i},'heal')" style="${inputStyle}">
          <button onclick="applyPetHp(${i},'heal')" style="padding:8px 16px;background:var(--green);color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;font-weight:600;">확인</button>
        </div>
      </div>
      <div style="border:1px solid var(--border);border-radius:6px;padding:12px;">
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;"><pf-icon name=sword></pf-icon> 피해</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="pet-hp-dmg" min="0" value="0" onkeydown="if(event.key==='Enter')applyPetHp(${i},'dmg')" style="${inputStyle}">
          <button onclick="applyPetHp(${i},'dmg')" style="padding:8px 16px;background:var(--red);color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;font-weight:600;">확인</button>
        </div>
      </div>
      <div style="border:1px solid var(--border);border-radius:6px;padding:12px;">
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;"><pf-icon name=tool></pf-icon> HP 직접 설정</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="pet-hp-set" min="0" value="${cur}" onkeydown="if(event.key==='Enter')applyPetHp(${i},'set')" style="${inputStyle}">
          <button onclick="applyPetHp(${i},'set')" style="padding:8px 16px;background:var(--bg4);color:var(--text);border:1px solid var(--border2);border-radius:4px;cursor:pointer;font-size:13px;">확인</button>
        </div>
      </div>
      <div style="border:1px solid var(--border);border-radius:6px;padding:12px;">
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;"><pf-icon name=shield></pf-icon> 임시 HP</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="pet-hp-temp" min="0" value="${temp}" onkeydown="if(event.key==='Enter')applyPetHp(${i},'temp')" style="${inputStyle}">
          <button onclick="applyPetHp(${i},'temp')" style="padding:8px 16px;background:var(--bg4);color:var(--text);border:1px solid var(--border2);border-radius:4px;cursor:pointer;font-size:13px;">확인</button>
        </div>
      </div>
    </div>
  </div>`;
}

function applyPetHp(i, action) {
  const p = state.pets[i];
  if (action === 'heal') {
    const val = parseInt(document.getElementById('pet-hp-heal').value) || 0;
    p.hp.cur = Math.min(p.hp.max, p.hp.cur + val);
  } else if (action === 'dmg') {
    let val = parseInt(document.getElementById('pet-hp-dmg').value) || 0;
    let temp = p.hp.temp || 0;
    if (temp > 0) { const absorbed = Math.min(temp, val); temp -= absorbed; val -= absorbed; p.hp.temp = temp; }
    p.hp.cur = Math.max(0, p.hp.cur - val);
  } else if (action === 'set') {
    p.hp.cur = Math.min(p.hp.max, Math.max(0, parseInt(document.getElementById('pet-hp-set').value) || 0));
  } else if (action === 'temp') {
    p.hp.temp = Math.max(0, parseInt(document.getElementById('pet-hp-temp').value) || 0);
  }
  renderPets(); save(); closeModal();
}

// 현재 캐릭터의 사역마 사양(데이터 파생) — 대원칙 0: 개수는 familiar_progression 표에서, 후원자 고정 능력은
//   subclass_progression grant_familiar 칸에서 직접 읽음(하드코딩 없음). {total: 총 능력 수, patron: {slug,name,desc}|null}.
function _familiarSpec() {
  const cid = state.selectedClass?.id;
  const lv = (typeof getLevel === 'function') ? getLevel() : 1;
  const total = (typeof PF2eClass !== 'undefined' && PF2eClass.familiarAbilityCount) ? PF2eClass.familiarAbilityCount(cid, lv) : 2;
  let patron = null;
  const sub = state.selectedSubclass;
  if (sub && sub.id && sub.class_id === cid && typeof PF2eClass !== 'undefined' && PF2eClass.subclassGrantTable) {
    const fam = (PF2eClass.subclassGrantTable(sub.id, lv).familiar) || [];
    if (fam.length) {
      const slug = fam[0].slug;
      // 서브클래스 설명과 동일한 큐레이트 name/desc 우선(성장표가 함께 실음) → 없으면 데이터 사전(familiar_abilities.json) 폴백.
      const info = (PF2eClass.familiarAbility && PF2eClass.familiarAbility(slug)) || null;
      patron = { slug, name: fam[0].name || (info && info.name_ko) || slug, desc: fam[0].desc || (info && info.desc_ko) || '' };
    }
  }
  // 재주가 부여하는 사역마 능력(효과 테이블 familiar_ability, 예: 레시 패밀리어 → 식물/균류 택1). bonus=한도 밖 +1.
  //   후원자 고정(성장표)과 동일하게 "부여된(잠금) 능력"으로 취급 — 소비 통일(patron+재주 부여를 한 목록으로 표시).
  const featAbilities = [];
  if (typeof getEffectRows === 'function' && state.feats) {
    for (const f of Object.values(state.feats).flat()) {
      if (!f) continue;
      const fslug = (typeof featSlug === 'function') ? featSlug(f) : (f.id || '');
      for (const r of (getEffectRows(fslug) || [])) {
        if (r.type !== 'familiar_ability') continue;
        const abil = (r.target === '$choice') ? f.choice : r.target;
        if (!abil) continue;   // 아직 미선택(식물/균류) → 표시 보류
        const fi = (typeof PF2eClass !== 'undefined' && PF2eClass.familiarAbility) ? PF2eClass.familiarAbility(abil) : null;
        featAbilities.push({ slug: abil, name: (fi && fi.name_ko) || abil, desc: (fi && fi.desc_ko) || '', bonus: (r.value === 'bonus') });
      }
    }
  }
  return { total, patron, featAbilities };
}
// 펫(사역마)의 파생 필드(maxAbilities·patronAbility)를 데이터로 재계산 — 레벨/후원자 변경이 즉시 반영되도록 렌더 시 갱신.
function _syncFamiliarDerived(p) {
  if (!p || !p.isFamiliar) return;
  const spec = _familiarSpec();
  p.patronAbility = spec.patron;   // {slug,name,desc}|null — 후원자 고정 능력(자유선택에서 제외)
  p.featGrantedAbilities = spec.featAbilities || [];   // 재주 부여 능력(bonus=한도 밖)
  p.abilityLimit = spec.total;     // 기본 한도(후원자 고정 포함)
  const bonusN = p.featGrantedAbilities.filter(a => a.bonus).length;
  p.maxAbilities = spec.total + bonusN;   // 표시 총량 = 한도 + 보너스 능력 수
}

function renderPets() {
  const el = document.getElementById('pet-list');
  if (!el) return;
  if (!state.pets) state.pets = [];
  el.innerHTML = '';
  if (state.pets.length === 0) {
    el.innerHTML = '<div style="font-size:11px;color:var(--text2);text-align:center;padding:16px;"><span class="pc-only">반려동물을 추가하세요</span><span class="mobile-only">아직 등록한 동료가 없습니다.<br>동료를 추가하면 여기에서 능력과 체력을 관리할 수 있습니다.</span></div>';
    return;
  }
  state.pets.forEach((p, i) => {
    _syncFamiliarDerived(p);   // 데이터 파생(능력 개수·후원자 고정 능력) 갱신
    const hpPct = p.hp.max > 0 ? Math.round((p.hp.cur/p.hp.max)*100) : 0;
    const hpColor = hpPct > 50 ? '#2d8a5e' : hpPct > 25 ? '#a08a20' : '#a03030';
    // 마갑 적용 계산 (파손 시 AC 보너스 절반)
    const bd = p.bardingData || null;
    const bardingAC = bd ? (p.bardingBroken ? Math.floor(bd.ac / 2) : bd.ac) : 0;
    const effectiveAC = p.ac + bardingAC;
    const effectiveSpeed = Math.max(0, p.speed + (bd ? bd.speed : 0));
    const bardingCheckPen = bd ? bd.check : 0;
    const bardingDexCap = bd ? bd.dex : 99;
    el.innerHTML += `
    <div class="box pet-card" style="margin-bottom:10px;">
      <div class="pet-card-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <div>
          <span style="font-size:14px;font-weight:700;color:var(--accent);">${p.name}</span>
          <span style="font-size:10px;color:var(--text2);margin-left:6px;">${p.type||''}</span>
        </div>
        <div style="display:flex;gap:4px;">
          <button class="defense-btn" onclick="editPet(${i})">편집</button>
          ${!p.isFamiliar ? `<button class="defense-btn" onclick="openPetBarding(${i})">마갑</button>` : `<button class="defense-btn" onclick="openFamiliarAbilities(${i})">능력</button>`}
          <button class="defense-btn" onclick="openPetSkills(${i})">스킬</button>
          <button class="defense-btn" onclick="openPetConditions(${i})">상태</button>
          <button class="defense-btn danger" onclick="removePet(${i})">삭제</button>
        </div>
      </div>
      <!-- AC + HP -->
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px;">
        <div class="ac-shield" style="width:40px;height:40px;font-size:16px;line-height:40px;">${effectiveAC}</div>
        <div style="flex:1;">
          <div style="position:relative;background:var(--bg4);border:1px solid var(--border);border-radius:4px;height:22px;overflow:hidden;cursor:pointer;" onclick="openPetHpModal(${i})">
            <div style="position:absolute;left:0;top:0;bottom:0;width:${hpPct}%;background:${hpColor};border-radius:3px;transition:width .3s;"></div>
            ${(p.hp.temp||0) > 0 ? `<div style="position:absolute;right:0;top:0;bottom:0;width:${Math.min(100,(p.hp.temp/p.hp.max)*100)}%;background:#666;border-left:2px solid #999;"></div>` : ''}
            <div style="position:relative;z-index:1;display:flex;align-items:center;justify-content:center;height:100%;font-size:11px;font-weight:700;color:#fff;">HP ${p.hp.cur}/${p.hp.max}${(p.hp.temp||0)>0?' +임시'+p.hp.temp:''}</div>
          </div>
        </div>
      </div>
      ${p.barding && p.barding !== '없음' ? `<div style="font-size:10px;color:var(--text2);margin-bottom:4px;"><pf-icon name=shield></pf-icon> 마갑: <strong style="color:${p.bardingBroken?'var(--red-light)':'var(--text)'};">${p.bardingBroken?'파손된 ':''}${p.barding}</strong> <span style="color:var(--text2);">(AC+${bd?.ac||0} 민첩상한+${bd?.dex||0} 판정${bd?.check||0})</span>
        <button onclick="event.stopPropagation();togglePetBardingBroken(${i})" style="font-size:9px;padding:1px 6px;border-radius:3px;cursor:pointer;margin-left:4px;${p.bardingBroken?'background:var(--red-bg);color:var(--red-light);border:1px solid var(--red);':'background:var(--bg4);color:var(--text2);border:1px solid var(--border2);'}">${p.bardingBroken?'파손됨':'정상'}</button>
      </div>` : ''}
      ${(p.conditions && Object.keys(p.conditions).some(k=>p.conditions[k]>0)) ? `<div style="font-size:10px;color:var(--red-light);margin-bottom:4px;"><pf-icon name=alert></pf-icon> ${Object.entries(p.conditions).filter(([,v])=>v>0).map(([k,v])=>{const cd=CONDITIONS_DATA.find(c=>c.name===k);return cd?.valued?k+' '+v:k;}).join(', ')}</div>` : ''}
      <!-- Info row -->
      <div style="display:flex;gap:8px;font-size:10px;color:var(--text2);margin-bottom:6px;flex-wrap:wrap;">
        <span>이동 <strong style="color:${effectiveSpeed < p.speed ? 'var(--red-light)' : 'var(--text)'};">${effectiveSpeed}</strong>피트</span>
        <span>크기 <strong style="color:var(--text);">${p.size}</strong></span>
        ${p.senses ? `<span>감각 <strong style="color:var(--text);">${p.senses}</strong></span>` : ''}
      </div>
      <!-- Attacks -->
      ${(p.attacks||[]).length > 0 ? `<div style="margin-bottom:6px;">
        ${p.attacks.map(a => `<div style="display:flex;align-items:center;gap:8px;padding:3px 0;border-bottom:1px solid var(--border);font-size:12px;">
          <span style="font-weight:600;color:var(--text);min-width:60px;">${a.name}</span>
          <span style="color:var(--text2);">명중 <strong style="color:var(--accent);">${a.hit}</strong></span>
          <span style="color:var(--text2);">피해 <strong style="color:var(--text);">${a.dmg}</strong></span>
        </div>`).join('')}
      </div>` : ''}
      <!-- Saves + Stats -->
      <div style="display:flex;gap:6px;font-size:10px;margin-bottom:4px;flex-wrap:wrap;">
        <span style="color:var(--text2);">인내 <strong style="color:var(--text);">${p.fort>=0?'+':''}${p.fort}</strong></span>
        <span style="color:var(--text2);">반사 <strong style="color:var(--text);">${p.ref>=0?'+':''}${p.ref}</strong></span>
        <span style="color:var(--text2);">의지 <strong style="color:var(--text);">${p.will>=0?'+':''}${p.will}</strong></span>
        <span style="color:var(--text2);">지각 <strong style="color:var(--text);">${p.perc>=0?'+':''}${p.perc}</strong></span>
      </div>
      <div style="display:flex;gap:4px;font-size:10px;flex-wrap:wrap;">
        ${['str','dex','con','int','wis','cha'].map(a => `<span style="color:var(--text2);">${a.toUpperCase()} <strong style="color:${p[a]<0?'var(--red-light)':'var(--text)'};">${p[a]>=0?'+':''}${p[a]}</strong></span>`).join('')}
      </div>
      ${_familiarAbilitiesSectionHtml(p, i)}
      ${p.notes ? `<div style="font-size:10px;color:var(--text2);margin-top:4px;padding-top:4px;border-top:1px solid var(--border);">${p.notes}</div>` : ''}
    </div>`;
  });
}

// ── 마갑 모달 ──
function openPetBarding(i) {
  const p = state.pets[i];
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'pet-barding';
  document.getElementById('modal-title').textContent = p.name + ' — 마갑 선택';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = 'none';
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = 'none';
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.display = ''; listEl.style.width = ''; listEl.style.borderRight = ''; }
  const detail = document.getElementById('modal-detail');
  if (detail) { detail.style.display = ''; detail.innerHTML = '<div class="modal-detail-empty">마갑을 선택하면 상세 정보가 표시됩니다.</div>'; }

  const container = document.getElementById('modal-options');
  container.innerHTML = '';

  // 섹션 헤더
  const addHeader = (title) => {
    const h = document.createElement('div');
    h.className = 'opt-section-header';
    h.textContent = title;
    container.appendChild(h);
  };

  let lastCat = '';
  BARDING_DB.forEach(b => {
    if (b.category !== lastCat) { addHeader(b.category === '없음' ? '기본' : b.category); lastCat = b.category; }
    const isCur = (p.barding === b.name);
    const row = document.createElement('div');
    row.className = 'opt-row' + (isCur ? ' selected' : '');
    row.style.cursor = 'pointer';
    const priceText = b.ac > 0 ? (b.bulk >= 4 ? b.name.includes('합성') ? '12gp' : '20gp' : b.name.includes('패딩') ? '4sp' : b.name.includes('가죽') ? '4gp' : '10gp') : '';
    row.innerHTML = `
      <div class="opt-row-icon">${isCur ? '<pf-icon name=check></pf-icon>' : '<pf-icon name=shield></pf-icon>'}</div>
      <span class="opt-row-name" style="flex:1;">${b.name}</span>
      ${priceText ? `<span style="font-size:11px;color:var(--text2);">${priceText}</span>` : ''}`;

    row.addEventListener('click', () => {
      container.querySelectorAll('.opt-row').forEach(r => r.classList.remove('selected'));
      row.classList.add('selected');

      if (window.innerWidth > 900) {
        // PC: 디테일 패인에 상세 + 장착 버튼
        showBardingDetail(i, b);
      } else {
        // 모바일: 아코디언
        document.querySelectorAll('.opt-row-detail.open').forEach(d => d.classList.remove('open'));
        document.querySelectorAll('.opt-row.expanded').forEach(r => r.classList.remove('expanded'));
        row.classList.add('expanded');
        let dd = row.nextElementSibling;
        if (!dd || !dd.classList.contains('opt-row-detail')) { dd = document.createElement('div'); dd.className = 'opt-row-detail'; row.after(dd); }
        dd.innerHTML = buildBardingDetailHtml(b) + `<div style="display:flex;gap:6px;margin-top:8px;">
          <button onclick="applyBarding(${i},'${b.name}')" style="flex:1;padding:10px;background:var(--bg4);color:var(--text);border:1px solid var(--border2);border-radius:4px;font-size:13px;cursor:pointer;">획득</button>
          <button onclick="buyBarding(${i},'${b.name}')" style="flex:1;padding:10px;background:var(--accent-bg);color:var(--accent);border:1px solid var(--accent);border-radius:4px;font-size:13px;cursor:pointer;">구매</button>
        </div>`;
        dd.classList.add('open');
      }
    });
    container.appendChild(row);
  });
}

function buildBardingDetailHtml(b) {
  if (b.ac === 0) return '<div style="font-size:13px;color:var(--text);">마갑을 장착하지 않습니다.</div>';
  const prices = {'패딩 마갑':'4sp','가죽 마갑':'4gp','사슬 마갑':'10gp','합성 마갑':'12gp','반판 마갑':'20gp'};
  return `<div style="font-size:13px;line-height:1.8;">
    <strong>가격:</strong> ${prices[b.name]||'—'}<br>
    <strong>AC 보너스:</strong> +${b.ac}<br>
    <strong>민첩 상한:</strong> +${b.dex}<br>
    <strong>판정 페널티:</strong> ${b.check}<br>
    <strong>속도 페널티:</strong> ${b.speed === 0 ? '—' : b.speed + '피트'}<br>
    <strong>부피:</strong> ${b.bulk}<br>
    <strong>분류:</strong> ${b.category}
  </div>`;
}

function showBardingDetail(petIdx, b) {
  const detail = document.getElementById('modal-detail');
  if (!detail) return;
  detail.innerHTML = `
    <div class="modal-detail-title">${b.name}</div>
    ${b.category !== '없음' ? `<div class="modal-detail-tags"><span class="tag hl">${b.category}</span></div>` : ''}
    <div class="modal-detail-desc" style="margin-bottom:16px;">${buildBardingDetailHtml(b)}</div>
    <div class="equip-give-buy">
      <button class="btn-give" onclick="applyBarding(${petIdx},'${b.name}')">획득</button>
      <button class="btn-buy" onclick="buyBarding(${petIdx},'${b.name}')">구매</button>
    </div>`;
}

function buyBarding(petIdx, bardingName) {
  const prices = {'패딩 마갑':4,'가죽 마갑':400,'사슬 마갑':1000,'합성 마갑':1200,'반판 마갑':2000}; // in cp
  const costCp = prices[bardingName] || 0;
  if (costCp > 0) {
    const totalCp = getCurrencyTotalCp();
    if (totalCp < costCp) {
      alert('소지금이 부족합니다! (필요: ' + (costCp >= 100 ? Math.floor(costCp/100)+'gp' : costCp >= 10 ? Math.floor(costCp/10)+'sp' : costCp+'cp') + ')');
      return;
    }
    deductCurrency(costCp);
  }
  applyBarding(petIdx, bardingName);
}

function togglePetBardingBroken(i) {
  state.pets[i].bardingBroken = !state.pets[i].bardingBroken;
  renderPets(); save();
}

function applyBarding(petIdx, bardingName) {
  const p = state.pets[petIdx];
  const b = BARDING_DB.find(x => x.name === bardingName);
  p.barding = bardingName === '없음' ? null : bardingName;
  p.bardingData = bardingName === '없음' ? null : b;
  renderPets(); save(); closeModal();
}

// ── 스킬 모달 ──
function openPetSkills(i) {
  const p = state.pets[i];
  if (!p.skills) p.skills = {};
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'pet-skills';
  document.getElementById('modal-title').textContent = p.name + ' — 스킬';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = 'none';
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = 'none';
  modalSelected = null;
  // 리스트만 표시, 디테일 숨김, 모달 축소
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.display = ''; listEl.style.width = '100%'; listEl.style.borderRight = 'none'; }
  const detail = document.getElementById('modal-detail');
  if (detail) detail.style.display = 'none';
  const modalEl = document.querySelector('#modal-overlay .modal');
  if (modalEl && window.innerWidth > 900) { modalEl.style.maxWidth = '400px'; modalEl.style.height = '70vh'; }

  renderPetSkillList(i);
}

function renderPetSkillList(i) {
  const p = state.pets[i];
  if (!p.skills) p.skills = {};
  const container = document.getElementById('modal-options');
  container.innerHTML = '';
  const lv = getLevel();
  SKILLS.forEach(sk => {
    const rank = parseInt(p.skills[sk.id] || 0);
    const mod = p[sk.attr] || 0;
    const total = mod + rankBonus(rank, lv);   // 공용 정본(cs_calc)
    const rankLabel = RANK_LABELS[String(rank)] || '미숙련';
    const rankClass = RANK_CLASSES[String(rank)] || '';
    const row = document.createElement('div');
    row.className = 'opt-row';
    row.innerHTML = `
      <span class="prof-rank-badge ${rankClass}" style="flex-shrink:0;">${RANK_LETTERS[String(rank)]||'U'}</span>
      <span style="flex:1;font-size:12px;color:var(--text);">${sk.name} <span style="color:var(--text2);font-size:10px;">${sk.en}</span></span>
      <span style="font-size:13px;font-weight:700;color:var(--accent);width:30px;text-align:right;">${total>=0?'+':''}${total}</span>`;
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => {
      // 숙련 순환: 0→2→4→6→8→0
      const next = rank >= 8 ? 0 : rank + 2;
      p.skills[sk.id] = next;
      save();
      renderPetSkillList(i);
    });
    container.appendChild(row);
  });
}

// ── 상태이상 모달 ──
function openPetConditions(i) {
  const p = state.pets[i];
  if (!p.conditions) p.conditions = {};
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'pet-conditions';
  document.getElementById('modal-title').textContent = p.name + ' — 상태이상';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) { searchEl.style.display = ''; searchEl.value = ''; }
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = 'none';
  // PC: 리스트+디테일 모두 표시
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.display = ''; listEl.style.width = ''; listEl.style.borderRight = ''; }
  const detail = document.getElementById('modal-detail');
  if (detail) { detail.style.display = ''; detail.innerHTML = '<div class="modal-detail-empty">상태이상을 선택하면 상세 정보가 표시됩니다.</div>'; }

  renderPetCondList(i);
}

function renderPetCondList(i) {
  const p = state.pets[i];
  if (!p.conditions) p.conditions = {};
  const q = document.getElementById('modal-search')?.value?.toLowerCase() || '';
  const container = document.getElementById('modal-options');
  container.innerHTML = '';

  CONDITIONS_DATA.forEach(c => {
    if (c.id === 'broken') return; // 장비 상태이므로 제외
    if (c.class_only) return; // 클래스 전용 상태이상(저주에 묶인=오라클)은 펫에 해당 없음
    if (q && !c.name.includes(q) && !c.en.toLowerCase().includes(q)) return;
    const current = p.conditions[c.name] || 0;
    const isActive = c.valued ? current > 0 : !!current;
    const row = document.createElement('div');
    row.className = 'opt-row';
    row.style.cursor = 'pointer';
    row.innerHTML = `
      <div class="opt-row-icon" style="${isActive ? 'background:var(--red-bg);color:var(--red-light);' : ''}">${isActive ? '<pf-icon name=alert></pf-icon>' : '◻'}</div>
      <div style="flex:1;">
        <div class="opt-row-name">${c.name} <span style="color:var(--text2);font-size:10px;">${c.en}</span></div>
        <div style="font-size:10px;color:var(--text2);margin-top:2px;">${c.desc.substring(0, 60)}...</div>
      </div>
      ${isActive ? '<span style="color:var(--red-light);font-size:11px;font-weight:600;">' + (c.valued ? current : '활성') + '</span>' : ''}`;
    row.onclick = () => {
      const curVal = p.conditions[c.name] || 0;
      const statusText = c.valued ? `현재 수치: ${curVal}` + (c.max ? ` / ${c.max}` : '') : (curVal ? '활성' : '비활성');
      const btnHtml = `<div style="display:flex;gap:6px;margin-top:12px;">
        <button onclick="event.stopPropagation();petCondChange(${i},'${c.name}',1)" style="flex:1;padding:8px;background:var(--red-bg);color:var(--red-light);border:1px solid var(--red);border-radius:4px;cursor:pointer;font-size:12px;">${c.valued ? '+1 증가' : '적용'}</button>
        <button onclick="event.stopPropagation();petCondChange(${i},'${c.name}',-1)" style="flex:1;padding:8px;background:var(--bg4);color:var(--text2);border:1px solid var(--border2);border-radius:4px;cursor:pointer;font-size:12px;">${c.valued ? '-1 감소' : '해제'}</button>
      </div>`;

      if (window.innerWidth > 900) {
        // PC: 디테일 패인
        container.querySelectorAll('.opt-row').forEach(r => r.classList.remove('selected'));
        row.classList.add('selected');
        const detail = document.getElementById('modal-detail');
        if (detail) {
          detail.innerHTML = `<div class="modal-detail-title">${c.name}</div><div class="modal-detail-en">${c.en}</div>
            <div style="font-size:11px;color:var(--red-light);margin:8px 0;">${statusText}</div>
            <div class="modal-detail-desc">${c.desc}</div>${btnHtml}`;
        }
      } else {
        // 모바일: 아코디언
        const existing = row.nextElementSibling;
        if (existing && existing.classList.contains('opt-row-detail') && existing.classList.contains('open')) {
          existing.classList.remove('open'); row.classList.remove('expanded'); return;
        }
        document.querySelectorAll('.opt-row-detail.open').forEach(d => d.classList.remove('open'));
        document.querySelectorAll('.opt-row.expanded').forEach(r => r.classList.remove('expanded'));
        row.classList.add('expanded');
        let detailDiv = row.nextElementSibling;
        if (!detailDiv || !detailDiv.classList.contains('opt-row-detail')) {
          detailDiv = document.createElement('div'); detailDiv.className = 'opt-row-detail'; row.after(detailDiv);
        }
        detailDiv.innerHTML = `<div style="font-size:12px;line-height:1.6;margin-bottom:8px;">${c.desc}</div>
          <div style="font-size:11px;color:var(--red-light);margin-bottom:8px;">${statusText}</div>${btnHtml}`;
        detailDiv.classList.add('open');
      }
    };
    container.appendChild(row);
  });

  const searchEl = document.getElementById('modal-search');
  if (searchEl && !searchEl._petCondBound) {
    searchEl.addEventListener('input', () => renderPetCondList(i));
    searchEl._petCondBound = true;
  }
}

function petCondChange(i, name, dir) {
  const p = state.pets[i];
  if (!p.conditions) p.conditions = {};
  const cdata = CONDITIONS_DATA.find(c => c.name === name);
  if (!cdata) return;
  if (cdata.valued) {
    let cur = p.conditions[name] || 0;
    cur = dir > 0 ? Math.min(cur + 1, cdata.max || 99) : Math.max(cur - 1, 0);
    p.conditions[name] = cur;
  } else {
    p.conditions[name] = dir > 0 ? 1 : 0;
  }
  renderPets();
  save();
  renderPetCondList(i);
}

// ═══════════════════════════════════════════════
//  FAMILIARS (사역마)
// ═══════════════════════════════════════════════

const FAMILIAR_ABILITIES = [
  // 펫 능력 (Pet Feat abilities)
  {id:'amphibious',name:'수륙양생',en:'Amphibious',desc:'육지와 수중 모두 호흡 가능. 가장 높은 육상/수영 속도와 같은 육상 속도와 수영 속도를 얻습니다.'},
  {id:'burrower',name:'굴착',en:'Burrower',desc:'5피트 굴착 속도를 얻어 작은 구멍을 팝니다.'},
  {id:'climber',name:'등반',en:'Climber',desc:'25피트 등반 속도를 얻습니다.'},
  {id:'darkvision',name:'암시야',en:'Darkvision',desc:'암시야를 얻습니다.'},
  {id:'echolocation',name:'반향정위',en:'Echolocation',desc:'20피트 이내 청각을 정밀 감각으로 사용할 수 있습니다.'},
  {id:'fast',name:'빠른 이동',en:'Fast Movement',desc:'속도 중 하나가 25피트에서 40피트로 증가합니다.'},
  {id:'flier',name:'비행',en:'Flier',desc:'25피트 비행 속도를 얻습니다.'},
  {id:'manual-dex',name:'손재주',en:'Manual Dexterity',desc:'앞발 2개를 손처럼 사용하여 조작 행동을 할 수 있습니다.'},
  {id:'scent',name:'후각',en:'Scent',desc:'30피트 이내 부정확 후각 감각을 얻습니다.'},
  {id:'tough',name:'강인',en:'Tough',desc:'레벨당 최대 HP가 2 증가합니다.'},
  // 사역마 전용 능력
  {id:'accompanist',name:'반주자',en:'Accompanist',desc:'공연 판정 시 사역마가 함께 연주하여 +1 상황 보너스 (+2 달인 이상).'},
  {id:'construct',name:'구조체',en:'Construct',desc:'동물 특성 대신 구조체 특성. 사망/질병/탈진/피로/치유/마비/독/메스꺼움/의식불명/공허 면역. 강인 능력 필요.'},
  {id:'damage-avoid',name:'피해 회피',en:'Damage Avoidance',desc:'내성 유형 1개 선택. 해당 내성에 성공하면 피해를 받지 않음 (다른 효과는 적용).'},
  {id:'dragon',name:'드래곤',en:'Dragon',desc:'동물 특성 대신 드래곤 특성을 얻습니다.'},
  {id:'elemental',name:'원소',en:'Elemental',desc:'동물 특성 대신 원소 특성. 공기/땅/불/금속/물/나무 중 선택. 출혈/마비/독/수면/해당 원소 면역.'},
  {id:'focused-rejuv',name:'집중 회복',en:'Focused Rejuvenation',desc:'재집중 시 사역마가 레벨당 HP 1점 회복합니다.'},
  {id:'fungus',name:'균류',en:'Fungus',desc:'동물 특성 대신 균류 특성을 얻습니다.'},
  {id:'independent',name:'독립',en:'Independent',desc:'명령하지 않아도 매 라운드 1행동을 자체적으로 사용합니다.'},
  {id:'kinspeech',name:'동족어',en:'Kinspeech',desc:'같은 종의 동물과 대화 가능. 말하기 능력 + 6레벨 이상 필요.'},
  {id:'major-resist',name:'상위 저항',en:'Major Resistance',desc:'저항 능력의 저항값이 레벨과 같아집니다. 8레벨 이상 필요.'},
  {id:'master-form',name:'주인의 형상',en:'Master\'s Form',desc:'1행동으로 인간형 변신. 손재주+말하기 능력 필요.'},
  {id:'partner-crime',name:'범죄 동료',en:'Partner in Crime',desc:'기만/도둑질로 도움 시 자동 성공 (달인이면 대성공).'},
  {id:'plant',name:'식물',en:'Plant',desc:'동물 특성 대신 식물 특성을 얻습니다.'},
  {id:'plant-form',name:'식물 형태',en:'Plant Form',desc:'1행동으로 작은 식물로 변신. 식물 특성 필요.'},
  {id:'resistance',name:'저항',en:'Resistance',desc:'산, 냉기, 전기, 불, 독, 음파 중 2개 선택. 레벨 절반 저항 (최소 1).'},
  {id:'skilled',name:'숙련',en:'Skilled',desc:'곡예/은신 외 기술 1개 선택. 해당 기술 수정치 = 레벨 + 주문시전 속성 수정치.'},
  {id:'speech',name:'말하기',en:'Speech',desc:'주인이 아는 언어 1개를 이해하고 말할 수 있습니다.'},
  {id:'spellcasting',name:'주문시전',en:'Spellcasting',desc:'하루 1회 주문 시전 가능 (최고 랭크보다 5 낮은 주문). 6랭크 이상 필요.'},
  {id:'toolbearer',name:'도구 운반',en:'Toolbearer',desc:'가벼운 부피의 도구를 운반. 인접 시 도구 사용 가능. 손재주 필요.'},
  {id:'touch-telepathy',name:'접촉 텔레파시',en:'Touch Telepathy',desc:'접촉으로 주인과 텔레파시 소통. 말하기 능력 있으면 같은 언어 사용자와도 가능.'},
  {id:'valet',name:'시종',en:'Valet',desc:'턴 종료 전 2회까지 가벼운 부피 아이템을 가져와 주인 빈 손에 놓을 수 있습니다.'},
];

// 사역마 능력 아이콘 = FVTT 번들 아이콘(data/icons/). FVTT엔 능력별 고유 아트가 없어(전부 제네릭 Passive) →
//   능력 의미에 맞는 FVTT 게임 아이콘을 매핑(자연무기 테마 아이콘과 동일 방식, cs_monster _abilThemeIcon 참고).
const FAMILIAR_ABILITY_ICON_BASE = 'data/icons/';
const FAMILIAR_ABILITY_ICONS = {
  amphibious: 'icons/magic/water/water-hand.webp', burrower: 'icons/tools/hand/shovel-spade-steel-grey.webp',
  climber: 'icons/skills/movement/figure-running-gray.webp', darkvision: 'icons/magic/perception/eye-slit-orange.webp',
  echolocation: 'icons/magic/sonic/explosion-shock-sound-wave.webp', fast: 'icons/skills/movement/feet-winged-boots-blue.webp',
  flier: 'icons/creatures/abilities/wing-batlike-purple-blue.webp', 'manual-dex': 'icons/skills/social/diplomacy-handshake.webp',
  scent: 'icons/creatures/abilities/wolf-heads-swirl-purple.webp', tough: 'icons/magic/life/heart-glowing-red.webp',
  accompanist: 'icons/tools/instruments/drum-brown-red.webp', construct: 'icons/creatures/magical/construct-stone-earth-gray.webp',
  'damage-avoid': 'icons/magic/defensive/shield-barrier-deflect-gold.webp', dragon: 'icons/creatures/reptiles/dragon-winged-blue.webp',
  elemental: 'icons/magic/water/elemental-water.webp', 'focused-rejuv': 'icons/magic/life/heart-cross-green.webp',
  fungus: 'icons/magic/nature/leaf-glow-maple-green.webp', independent: 'icons/creatures/abilities/paw-glowing-yellow.webp',
  kinspeech: 'icons/skills/trades/music-singing-voice-blue.webp', 'major-resist': 'icons/magic/defensive/barrier-shield-dome-blue-purple.webp',
  'master-form': 'icons/magic/control/silhouette-hold-change-blue.webp', 'partner-crime': 'icons/magic/control/mouth-smile-deception-purple.webp',
  plant: 'icons/magic/nature/leaf-glow-green.webp', 'plant-form': 'icons/magic/nature/leaf-armor-scale-green.webp',
  resistance: 'icons/magic/defensive/shield-barrier-blue.webp', skilled: 'icons/sundries/books/book-embossed-blue.webp',
  speech: 'icons/skills/trades/music-singing-voice-blue.webp', spellcasting: 'icons/magic/control/silhouette-aura-energy.webp',
  toolbearer: 'icons/tools/hand/shovel-spade-steel-grey.webp', 'touch-telepathy': 'icons/commodities/biological/organ-brain-pink-purple.webp',
  valet: 'icons/skills/social/diplomacy-handshake-yellow.webp',
};
const FAMILIAR_PATRON_ICON = 'icons/magic/light/explosion-star-glow-blue.webp';   // 후원자 고정 능력(고유)
const FAMILIAR_DEFAULT_ICON = 'icons/creatures/abilities/paw-print-tan.webp';
function _familiarAbilityIconUrl(id) { return FAMILIAR_ABILITY_ICON_BASE + (FAMILIAR_ABILITY_ICONS[id] || FAMILIAR_DEFAULT_ICON) + '?v=0.361'; }
function _familiarPatronIconUrl() { return FAMILIAR_ABILITY_ICON_BASE + FAMILIAR_PATRON_ICON + '?v=0.361'; }

// 사역마 능력 박스(재주 카드형): 아이콘 + 이름 + 설명. locked=후원자 고정(강조 테두리 + 🔒).
function _familiarAbilityBoxHtml(icon, name, sub, desc, locked) {
  return `<div style="display:flex;align-items:flex-start;gap:8px;padding:6px 8px;background:var(--bg3);border:1px solid ${locked ? 'var(--accent)' : 'var(--border2)'};border-radius:6px;">
    <img src="${icon}" loading="lazy" style="width:28px;height:28px;border-radius:5px;flex-shrink:0;object-fit:cover;" onerror="this.src='${FAMILIAR_ABILITY_ICON_BASE + FAMILIAR_DEFAULT_ICON}?v=0.361'">
    <div style="flex:1;min-width:0;">
      <div style="font-size:11px;font-weight:600;color:var(--text);">${locked ? '<pf-icon name=lock></pf-icon> ' : ''}${name}${sub ? ` <span style="color:var(--text2);font-weight:400;font-size:9px;">${sub}</span>` : ''}</div>
      ${desc ? `<div style="font-size:9.5px;color:var(--text2);line-height:1.45;margin-top:2px;">${desc}</div>` : ''}
    </div>
  </div>`;
}
// 사역마 활성화 능력 전체 섹션(후원자 고정 + 자유 선택) — 펫 시트 능력치 아래 표시.
function _familiarAbilitiesSectionHtml(p, petIdx) {
  if (!p.isFamiliar) return '';
  const boxes = [];
  if (p.patronAbility) boxes.push(_familiarAbilityBoxHtml(_familiarPatronIconUrl(), p.patronAbility.name, '후원자 고정', p.patronAbility.desc || '', true));
  for (const g of (p.featGrantedAbilities || [])) boxes.push(_familiarAbilityBoxHtml(_familiarAbilityIconUrl(g.slug), g.name, g.bonus ? '재주 부여 · 보너스' : '재주 부여', g.desc || '', true));
  for (const id of (p.familiarAbilities || [])) {
    const a = FAMILIAR_ABILITIES.find(x => x.id === id);
    if (a) boxes.push(_familiarAbilityBoxHtml(_familiarAbilityIconUrl(id), a.name, a.en, a.desc || '', false));
    else boxes.push(_familiarAbilityBoxHtml(_familiarAbilityIconUrl(id), id, '', '', false));
  }
  const total = p.maxAbilities || 2, used = (p.patronAbility ? 1 : 0) + (p.featGrantedAbilities || []).length + (p.familiarAbilities || []).length;
  const header = `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px;">
      <span style="font-size:10px;color:var(--text2);"><pf-icon name=paw></pf-icon> 사역마 능력 <span style="color:var(--text);">${used}/${total}</span></span>
      <button class="defense-btn" style="padding:1px 8px;font-size:10px;" onclick="openFamiliarAbilities(${petIdx})">능력 선택</button>
    </div>`;
  const body = boxes.length ? `<div style="display:grid;grid-template-columns:1fr;gap:4px;">${boxes.join('')}</div>`
    : `<div style="font-size:10px;color:var(--text2);padding:4px 0;">아직 선택한 능력이 없습니다. 「능력 선택」을 누르세요.</div>`;
  return `<div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border);">${header}${body}</div>`;
}

function addFamiliar() {
  if (!state.pets) state.pets = [];
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'familiar-add';
  document.getElementById('modal-title').textContent = '사역마 추가';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = 'none';
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = 'none';
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.display = ''; listEl.style.width = '100%'; listEl.style.borderRight = 'none'; }
  const detail = document.getElementById('modal-detail');
  if (detail) detail.style.display = 'none';

  const lv = getLevel();
  const spellAttr = getClassKeyAttr() || 'cha';
  const spellMod = getMod(spellAttr);
  const hp = 5 * lv;
  // AC/내성 = 주인과 동일
  const masterAC = parseInt(document.getElementById('val-ac')?.textContent || 10);
  const masterFort = parseInt(document.getElementById('val-fort')?.textContent || 0);
  const masterRef = parseInt(document.getElementById('val-ref')?.textContent || 0);
  const masterWill = parseInt(document.getElementById('val-will')?.textContent || 0);
  const percMod = Math.max(spellMod + lv, 3 + lv);

  const container = document.getElementById('modal-options');
  container.innerHTML = `<div style="padding:16px;">
    <div style="border-left:3px solid var(--accent);padding-left:10px;margin-bottom:12px;">
      <div style="font-size:12px;color:var(--text2);line-height:1.6;">
        사역마는 마법적 유대로 연결된 작은 생물입니다.<br>
        <strong>HP:</strong> 5 × 레벨 = <strong style="color:var(--text);">${hp}</strong><br>
        <strong>AC:</strong> 주인과 동일 = <strong style="color:var(--text);">${masterAC}</strong><br>
        <strong>내성:</strong> 주인과 동일 (인내 ${masterFort>=0?'+':''}${masterFort}, 반사 ${masterRef>=0?'+':''}${masterRef}, 의지 ${masterWill>=0?'+':''}${masterWill})<br>
        <strong>지각/곡예/은신:</strong> 주문시전 속성(${spellAttr.toUpperCase()}) + 레벨 = <strong style="color:var(--text);">${percMod>=0?'+':''}${percMod}</strong><br>
        <strong>크기:</strong> 극소형 (Tiny)<br>
        <strong>속도:</strong> 25피트<br>
        ${(() => { const s = _familiarSpec(); const free = s.total - (s.patron ? 1 : 0); return `<strong>능력:</strong> 총 ${s.total}개${s.patron ? ` (후원자 고정 «${s.patron.name}» 1개 + 자유 선택 ${free}개)` : ` (자유 선택, 재주로 증가 가능)`}`; })()}
      </div>
    </div>
    <div style="margin-bottom:12px;">
      <label style="font-size:10px;color:var(--text2);">사역마 이름</label>
      <input id="familiar-name" placeholder="이름..." style="width:100%;background:var(--bg3);border:1px solid var(--border2);color:var(--text);padding:6px;border-radius:4px;font-size:14px;">
    </div>
    <div style="margin-bottom:12px;">
      <label style="font-size:10px;color:var(--text2);">외형 (박쥐, 고양이, 여우, 까마귀, 뱀 등)</label>
      <input id="familiar-form" placeholder="고양이" style="width:100%;background:var(--bg3);border:1px solid var(--border2);color:var(--text);padding:6px;border-radius:4px;font-size:13px;">
    </div>
    <button onclick="createFamiliar()" style="width:100%;padding:10px;background:var(--accent);color:#000;border:none;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;">생성</button>
  </div>`;
}

function createFamiliar() {
  const name = document.getElementById('familiar-name')?.value;
  const form = document.getElementById('familiar-form')?.value || '고양이';
  if (!name) { alert('이름을 입력하세요.'); return; }

  const lv = getLevel();
  const spellAttr = getClassKeyAttr() || 'cha';
  const spellMod = getMod(spellAttr);
  const hp = 5 * lv;
  const masterAC = parseInt(document.getElementById('val-ac')?.textContent || 10);
  const masterFort = parseInt(document.getElementById('val-fort')?.textContent || 0);
  const masterRef = parseInt(document.getElementById('val-ref')?.textContent || 0);
  const masterWill = parseInt(document.getElementById('val-will')?.textContent || 0);
  const percMod = Math.max(spellMod + lv, 3 + lv);

  if (!state.pets) state.pets = [];
  state.pets.push({
    name, type: '사역마', isFamiliar: true, familiarForm: form,
    hp: {cur: hp, max: hp},
    ac: masterAC, speed: 25, size: '극소형',
    str: -1, dex: 1, con: 0, int: -1, wis: 1, cha: -1,
    fort: masterFort, ref: masterRef, will: masterWill,
    perc: percMod,
    senses: '저광 시야',
    attacks: [],
    familiarAbilities: [], // 자유 선택 능력 ID 목록
    maxAbilities: _familiarSpec().total,   // 데이터 파생(familiar_progression) — 하드코딩 제거
    ownerClass: state.selectedClass?.id || '',
    notes: '외형: ' + form,
  });
  const _np = state.pets[state.pets.length - 1];
  _syncFamiliarDerived(_np);   // 후원자 고정 능력 즉시 부착
  renderPets(); save(); closeModal();
}

// 자유 선택 가능 능력 수 = 기본 한도 − 잠금(한도 내) 능력. 후원자 고정·재주 부여(비보너스)는 한도를 차지, 보너스(레시)는 한도 밖이라 자유 슬롯 차감 안 함.
function _familiarFreeMax(p) {
  const nonBonus = (p.patronAbility ? 1 : 0) + ((p.featGrantedAbilities || []).filter(a => !a.bonus).length);
  return Math.max(0, (p.abilityLimit != null ? p.abilityLimit : (p.maxAbilities || 2)) - nonBonus);
}

function openFamiliarAbilities(petIdx) {
  const p = state.pets[petIdx];
  if (!p.familiarAbilities) p.familiarAbilities = [];
  _syncFamiliarDerived(p);   // 개수·후원자 고정 능력 데이터 최신화
  const max = _familiarFreeMax(p);

  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'familiar-abilities';
  document.getElementById('modal-title').textContent = p.name + ' — 능력 선택 (' + p.familiarAbilities.length + '/' + max + ')';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) { searchEl.style.display = ''; searchEl.value = ''; }
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) { confirmBtn.style.display = ''; confirmBtn.textContent = '완료'; }
  modalSelected = null;
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.display = ''; listEl.style.width = ''; listEl.style.borderRight = ''; }
  const detail = document.getElementById('modal-detail');
  if (detail) { detail.style.display = ''; detail.innerHTML = '<div class="modal-detail-empty">능력을 선택하면 상세 정보가 표시됩니다.</div>'; }

  renderFamiliarAbilityList(petIdx);
}

function renderFamiliarAbilityList(petIdx) {
  const p = state.pets[petIdx];
  const selected = p.familiarAbilities || [];
  const max = _familiarFreeMax(p);
  const isFull = selected.length >= max;
  const q = document.getElementById('modal-search')?.value?.toLowerCase() || '';
  const container = document.getElementById('modal-options');
  container.innerHTML = '';

  const titleEl = document.getElementById('modal-title');
  if (titleEl) titleEl.textContent = p.name + ' — 능력 선택 (' + selected.length + '/' + max + ')';

  // 후원자 고정 능력(잠금) — 서브클래스 성장 데이터에서 부여. 해제 불가, 자유 슬롯을 차지하지 않음.
  if (p.patronAbility) {
    const pa = p.patronAbility;
    const lock = document.createElement('div');
    lock.className = 'opt-row selected';
    lock.style.cursor = 'default';
    lock.innerHTML = `
      <div class="opt-row-icon"><pf-icon name=lock></pf-icon></div>
      <div style="flex:1;">
        <div class="opt-row-name">${pa.name} <span style="color:var(--text2);font-size:10px;">후원자 고정</span></div>
      </div>`;
    lock.addEventListener('click', () => {
      const detail = document.getElementById('modal-detail');
      if (detail && window.innerWidth > 900) {
        container.querySelectorAll('.opt-row').forEach(r => r.classList.remove('selected'));
        lock.classList.add('selected');
        detail.innerHTML = `<div class="modal-detail-title">${pa.name}</div>
          <div class="modal-detail-en">후원자가 부여한 고정 사역마 능력 — 항상 선택됨</div>
          <div class="modal-detail-desc" style="margin-top:10px;">${pa.desc || '후원자 설명 참조.'}</div>`;
      }
    });
    container.appendChild(lock);
  }
  // 재주 부여(레시 등) 잠금 능력 — 후원자 고정과 동일한 잠금 행. bonus는 한도 밖.
  for (const g of (p.featGrantedAbilities || [])) {
    const lock = document.createElement('div');
    lock.className = 'opt-row selected';
    lock.style.cursor = 'default';
    const tag = g.bonus ? '재주 부여 · 보너스' : '재주 부여';
    lock.innerHTML = `
      <div class="opt-row-icon"><pf-icon name=lock></pf-icon></div>
      <div style="flex:1;">
        <div class="opt-row-name">${g.name} <span style="color:var(--text2);font-size:10px;">${tag}</span></div>
      </div>`;
    lock.addEventListener('click', () => {
      const detail = document.getElementById('modal-detail');
      if (detail && window.innerWidth > 900) {
        container.querySelectorAll('.opt-row').forEach(r => r.classList.remove('selected'));
        lock.classList.add('selected');
        detail.innerHTML = `<div class="modal-detail-title">${g.name}</div>
          <div class="modal-detail-en">재주가 부여한 사역마 능력 — 항상 선택됨${g.bonus ? ' (한도 밖 보너스)' : ''}</div>
          <div class="modal-detail-desc" style="margin-top:10px;">${g.desc || ''}</div>`;
      }
    });
    container.appendChild(lock);
  }

  FAMILIAR_ABILITIES.forEach(a => {
    if (q && !a.name.includes(q) && !a.en.toLowerCase().includes(q)) return;
    const isSelected = selected.includes(a.id);
    const row = document.createElement('div');
    row.className = 'opt-row' + (isSelected ? ' selected' : '');
    if (!isSelected && isFull) row.style.opacity = '0.4';
    row.innerHTML = `
      <div class="opt-row-icon">${isSelected ? '<pf-icon name=check></pf-icon>' : '<pf-icon name=star></pf-icon>'}</div>
      <div style="flex:1;">
        <div class="opt-row-name">${a.name} <span style="color:var(--text2);font-size:10px;">${a.en}</span></div>
      </div>`;
    row.style.cursor = (isSelected || !isFull) ? 'pointer' : 'default';

    row.addEventListener('click', () => {
      // PC: 디테일 표시
      const detail = document.getElementById('modal-detail');
      if (detail && window.innerWidth > 900) {
        container.querySelectorAll('.opt-row').forEach(r => r.classList.remove('selected'));
        row.classList.add('selected');
        detail.innerHTML = `<div class="modal-detail-title">${a.name}</div>
          <div class="modal-detail-en">${a.en}</div>
          <div class="modal-detail-desc" style="margin-top:10px;">${a.desc}</div>
          <button onclick="toggleFamiliarAbility(${petIdx},'${a.id}')" style="width:100%;margin-top:12px;padding:8px;background:${isSelected?'var(--red-bg)':'var(--accent)'};color:${isSelected?'var(--red-light)':'#000'};border:${isSelected?'1px solid var(--red)':'none'};border-radius:4px;cursor:pointer;font-size:13px;font-weight:600;">${isSelected ? '해제' : '선택'}</button>`;
      } else {
        // 모바일: 직접 토글
        toggleFamiliarAbility(petIdx, a.id);
      }
    });
    container.appendChild(row);
  });

  const searchEl = document.getElementById('modal-search');
  if (searchEl && !searchEl._famAbBound) {
    searchEl.addEventListener('input', () => renderFamiliarAbilityList(petIdx));
    searchEl._famAbBound = true;
  }
}

function toggleFamiliarAbility(petIdx, abilityId) {
  const p = state.pets[petIdx];
  if (!p.familiarAbilities) p.familiarAbilities = [];
  const max = _familiarFreeMax(p);
  const idx = p.familiarAbilities.indexOf(abilityId);
  if (idx >= 0) {
    p.familiarAbilities.splice(idx, 1);
  } else if (p.familiarAbilities.length < max) {
    p.familiarAbilities.push(abilityId);
  }
  renderPets(); save();
  renderFamiliarAbilityList(petIdx);
}

// ═══════════════════════════════════════════════
//  캐릭터 초상 (state.portrait) — 시트 아바타 + 맵 토큰 img 출처
// ═══════════════════════════════════════════════
function onPickPortrait() {
  const inp = document.getElementById('portrait-input');
  if (inp) { inp.value = ''; inp.click(); }
}
function onPortraitFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (typeof MapSync === 'undefined') { alert('이미지 처리를 불러올 수 없습니다.'); return; }
  MapSync.resizeTokenImage(file).then(function(r) {
    state.portrait = r.dataUrl;
    renderPortrait();
    save();
    // 세션 중 내 토큰이 있으면 초상 즉시 반영
    if (MapSync.isActive && MapSync.isActive() && !MapSync.isGM()) {
      const mine = MapSync.myToken();
      if (mine) MapSync.upsertToken(mine.id, { img: r.dataUrl });
    }
  }).catch(function(err) { console.error('[portrait]', err); alert('초상 업로드 실패: ' + err); });
}
function renderPortrait() {
  const el = document.getElementById('char-portrait');
  if (!el) return;
  if (state.portrait) {
    el.style.backgroundImage = 'url(' + state.portrait + ')';
    el.classList.add('has-img');
  } else {
    el.style.backgroundImage = '';
    el.classList.remove('has-img');
  }
}

// 아이콘 맵 선로딩 (fetch는 DOM 불필요 — 즉시 시작, 로드 후 열린 탭 소급 렌더)
_loadIconMap();
_loadCompanions();   // 동물 동료 스탯블록(파생 단일소스) 선로딩 — 펫 픽커는 사용자 액션으로 열려 로드 후 접근
_loadConditions();   // 상태이상 카탈로그(파생 단일소스) 선로딩 — 로드 후 그리드 소급 재렌더
// L3 효과 override 선로딩 (data/override/effect_groups.json — 재주/유산/배경 자동화 override)
if (typeof _loadEffectOverride === 'function') _loadEffectOverride();

