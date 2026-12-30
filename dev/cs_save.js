// ═══════════════════════════════════════════════
//  SAVE / LOAD  — 저장과 불러오기는 연동 엔진(cs_sync.js) 하나를 거친다
// ═══════════════════════════════════════════════
// 개인 슬롯, 세션 플레이어, GM 시트 관리가 모두 같은 길을 쓴다:
//   openCharacterDoc(uid, slot)  문서를 열어 화면에 올리고 실시간으로 맞춘다
//   save()                       "뭔가 바뀌었을 수 있다" — 실제로 바뀐 항목이 있을 때만 엔진이 쓴다
//   autoSaveNow()                지금 바로 저장      forceSaveNow()  사용자가 시킨 초기화·삭제(내용이 크게 줄어도 저장)

// 캐릭터 데이터 풍부도 — 내용이 통째로 사라지는 저장·불러오기를 알아채는 데 쓴다
function _charRichness(data) {
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) { return 0; } }
  if (!data || typeof data !== 'object') return 0;
  var s = 0;
  var nm = data.fields && data.fields.name; if (nm && String(nm).trim()) s += 2;
  if (data.selectedClass) s += 3; if (data.selectedAncestry) s += 1; if (data.selectedHeritage) s += 1;
  var lv = parseInt(data.fields && data.fields.level) || 1; if (lv > 1) s += Math.min(lv, 20);
  function cnt(o) { var n = 0; if (o && typeof o === 'object') for (var k in o) if (Array.isArray(o[k])) n += o[k].length; return n; }
  s += cnt(data.feats) + cnt(data.spells) + cnt(data.boosts);
  if (Array.isArray(data.weapons)) s += data.weapons.length;
  if (Array.isArray(data.equip)) s += data.equip.length;
  if (data.growth && typeof data.growth === 'object') s += Object.keys(data.growth).length;
  return s;
}

// ── 사용자가 손댄 흔적 ──
// 엔진은 이것으로 "받은 뒤 아무것도 하지 않았으면 쓰지 않는다", "입력 중이면 받은 변경을 미룬다"를 가린다.
var _userActs = 0, _userActAt = 0, _userTypeAt = 0;
['pointerdown', 'keydown', 'input', 'change'].forEach(function (ev) {
  document.addEventListener(ev, function () {
    _userActs++; _userActAt = Date.now();
    if (ev === 'keydown' || ev === 'input') _userTypeAt = _userActAt;
  }, true);
});

// 받은 변경을 지금 화면에 올려도 되는가 — 고르는 창이 열려 있거나 방금 누른 것이 처리 중이면 미룬다
var _SYNC_BUSY_UI = '.modal-overlay:not(.hidden), .session-overlay:not(.hidden), dialog[open], .pi-overlay, .bonus-roll-overlay, #gear-menu.open, #bugreport-modal.open';
function _syncCanApply() {
  if (document.querySelector(_SYNC_BUSY_UI)) return false;
  var t = Date.now();
  if (t - _userActAt < 800) return false;
  var ae = document.activeElement;
  if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && t - _userTypeAt < 2500) return false;   // 글자를 치는 중
  return true;
}

// 화면에 올리는 동안 입력을 잠깐 막는다(보이지 않는 막) — 반쯤 올라간 화면을 누르지 못하게
function _syncFreeze(on) {
  var el = document.getElementById('sync-freeze');
  if (!el) { el = document.createElement('div'); el.id = 'sync-freeze'; document.body.appendChild(el); }
  el.classList.toggle('on', !!on);
}

// 모든 UI 재구축
function _rebuildAllUI() {
  if (typeof buildSkills === 'function') buildSkills();
  if (typeof buildConditions === 'function') buildConditions();
  if (typeof renderEquip === 'function') renderEquip();
  if (typeof renderContainers === 'function') renderContainers();
  if (typeof renderFormulas === 'function') renderFormulas();
  if (typeof renderLanguages === 'function') renderLanguages();
  if (typeof renderPets === 'function') renderPets();
  if (typeof renderFeats === 'function') renderFeats();
  if (typeof updateSpellSlotsForClass === 'function') updateSpellSlotsForClass();
  if (typeof renderSpells === 'function') renderSpells();
  if (typeof renderWeapons === 'function') renderWeapons();
  if (typeof renderArmorCard === 'function') renderArmorCard();
  if (typeof renderShieldCard === 'function') renderShieldCard();
}

// 받은 판을 올릴 때는 다시 계산하되, 저장본의 HP·빈사·부상·영웅 점수는 그대로 둔다(계산이 덮어쓰지 않게)
function _preserveAndRecalc() {
  var ids = ['hp-cur', 'dying', 'wounded', 'hero-points'], kept = {};
  ids.forEach(function (id) { var el = document.getElementById(id); if (el) kept[id] = el.value; });
  recalcAll();
  ids.forEach(function (id) { var el = document.getElementById(id); if (el && id in kept) el.value = kept[id]; });
}

// 다른 캐릭터(또는 같은 캐릭터의 새 판)를 올리기 전에 이전 내용을 비운다.
// ⚠ loadData는 저장본에 있는 칸만 덮어쓴다(if(d.X)). 비우지 않으면 새 판에 없는 칸이 이전 값으로 남는다.
function _resetSheetForSwitch() {
  // ── state 초기 템플릿으로 리셋 ──
  state.selectedClass = null; state.selectedSubclass = null;
  state.selectedAncestry = null; state.selectedBackground = null; state.selectedHeritage = null;
  state.portrait = null; state.plannedFeats = {};
  state.boosts = { ancFixed:[], ancFlaw:[], ancFree:[], bg:[], cls:null, lv1:[], lv5:[], lv10:[], lv15:[], lv20:[] };
  state.weapons = []; state.equip = []; state.containers = []; state.formulas = []; state.languages = []; state.pets = []; state.petSheets = {};
  if (typeof DesktopPets !== "undefined") DesktopPets.reset();
  state.spells = { cantrip:[], known:[], focus:[], innate:[] };
  state.rituals = []; if (typeof renderRituals === 'function') renderRituals();
  state.cantripSlots = 5; state.spellSlots = {}; state.spellSlotsUsed = {}; state.signatureSpells = {};
  state.spellbookMarks = {}; state.familiarSpells = null; state.preparedSpells = null;
  state.feats = { special:[], ancestry:[], class:[], general:[], skill:[], archetype:[], other:[] };
  state.conditions = {}; state.growth = {}; state.extraSpeeds = {};
  state.deity = null; state.divineFont = null; state.sanctification = null; state.divineFontUsed = 0;
  state.bloodlineExemplar = null; state.classFeatureChoices = {};
  state.coreChoices = {}; state.coreToggles = {}; state.extraCasters = {}; state.customLores = []; state.tempSkillTrained = null; state.tempSkillExpert = null; state.classSkillChoices = []; state.initialChoices = null;
  state.shieldRaised = false; state.trainableSkillSlots = 0;
  delete state.armorPotency; delete state.armorResilient; delete state.armorStowed; delete state.shieldStowed;
  // 저장본에 값이 있을 때만 읽는 칸과 빈 시트에서는 읽지 않는 칸: 비우지 않으면 앞 캐릭터의 값이 다음 캐릭터에 저장된다
  state.devotionSpell = null; state.championBlessing = null; state._deityWeapon = null;
  state.innateSpellsUsed = {}; state.bonusSpellSlots = {}; state.armorMaterial = null; state.armorBulkOverride = null;
  state.vision = null; state.size = null;

  // ── DOM 입력/버튼 리셋(loadData가 '존재 시에만' 세팅하는 값들) ──
  var g = function(id){ return document.getElementById(id); };
  var setv = function(id, v){ var el = g(id); if (el) el.value = v; };
  ['f-name','name','f-xp','xp','f-age','f-gender','f-notes','notes','hp-cur','hp-max','hp-temp','shield-hp-cur'].forEach(function(id){ setv(id, ''); });
  setv('f-level','1'); setv('level','1'); setv('speed','25');
  setv('dying','0'); setv('wounded','0'); setv('fp-cur','0'); setv('fp-max','0');
  setv('hero-points','1'); if (typeof loadHeroPoints === 'function') { try { loadHeroPoints(1); } catch(e){} }
  ['ac','fort','ref','will','perc','classdc','spatk'].forEach(function(p){ setv('prof-'+p, '0'); });
  ['simple','martial','advanced','unarmed'].forEach(function(c){ setv('prof-weapon-'+c, '0'); });
  ['light','medium','heavy','unarmored'].forEach(function(c){ setv('prof-armor-'+c, '0'); });
  setv('spell-tradition', ''); setv('spell-type', '');
  if (typeof SKILLS !== 'undefined') SKILLS.forEach(function(sk){ setv('sk-prof-'+sk.id, '0'); setv('lore-name-'+sk.id, ''); });
  ['name','ac','dex'].forEach(function(k){ setv('armor-'+k, k==='name' ? '' : '0'); });
  ['name','ac','hard','hp'].forEach(function(k){ setv('shield-'+k, k==='name' ? '' : '0'); });
  ['gp','sp','cp','pp'].forEach(function(c){ setv('cur-'+c, ''); });
}

// 서버본 하나를 화면에 올린다. obj 가 없으면 빈 시트.
//   o.first  문서를 처음 여는 것(슬롯·플레이어 전환 포함). 아니면 같은 문서의 새 판을 받은 것.
// 불러오기를 마치면 o.onLoaded() 를 부르고, 뒤늦게 채워지는 칸(loadData의 지연 복원)까지 끝나면 풀린다.
function _syncApply(obj, o) {
  var ready = _uiReady ? Promise.resolve() : new Promise(function (res) { var t = setInterval(function () { if (_uiReady) { clearInterval(t); res(); } }, 30); });
  return ready.then(function () {
    // 카탈로그가 덜 왔으면 loadData가 스스로 나중으로 미룬다 → 그러면 빈 화면이 기준이 되므로 먼저 기다린다
    if (typeof catalogsReady === 'function' && !catalogsReady() && typeof _ensureAllCatalogs === 'function') return _ensureAllCatalogs();
  }).then(function () {
    var ae = document.activeElement, focusId = (!o.first && ae && ae.id) ? ae.id : null, sel = null;
    if (focusId) { try { sel = [ae.selectionStart, ae.selectionEnd]; } catch (e) {} }
    var sy = window.scrollY, back = o.first ? null : _scrollMark();
    _syncFreeze(true);
    try {
      var prev = _loadComplete;
      _loadComplete = false;
      _resetSheetForSwitch();
      if (obj) { loadData(obj); if (_loadError) throw _loadError; }   // 반쯤 불러온 화면으로 저장본을 덮지 않게 여기서 멈춘다
      _rebuildAllUI();
      if (o.first) { _cloudResolved = true; _loadComplete = false; _checkReady(); recalcAll(); }
      else { _preserveAndRecalc(); _loadComplete = prev; }
      // 저장본이 화면에 제대로 올라갔는지 확인 — 반쯤만 올라간 화면을 기준으로 삼으면 그 뒤 저장이 내용을 지운다
      if (obj) {
        var want = _charRichness(obj), got = _charRichness(collectData());
        if (want >= 8 && got < Math.ceil(want * 0.5)) throw new Error('저장본이 화면에 다 올라가지 않음 (' + got + '/' + want + ')');
      }
    } catch (e) { _syncFreeze(false); throw e; }
    if (back) back();
    if (o.onLoaded) o.onLoaded();
    return new Promise(function (res) { setTimeout(res, 90); }).then(function () {
      _syncFreeze(false);
      if (focusId) {
        var el = document.getElementById(focusId);
        if (el && document.activeElement !== el) { try { el.focus({ preventScroll: true }); if (sel && sel[0] != null) el.setSelectionRange(sel[0], sel[1]); } catch (e) {} }
      }
      if (!o.first && Math.abs(window.scrollY - sy) > 2) window.scrollTo(0, sy);
    });
  });
}

// ── 상태 표시(저장 상태 글자) ──
var _SYNC_STATUS = {
  loading:  ['불러오는 중...', 'var(--accent)'],
  synced:   ['저장완료', 'var(--green)'],
  dirty:    ['미저장', '#f5c518'],
  saving:   ['저장 중...', 'var(--accent)'],
  retry:    ['저장 실패 — 다시 시도 중', 'var(--red-light)'],
  incoming: ['받은 변경 대기 중', 'var(--accent)'],
  applying: ['동기화 중...', 'var(--accent)'],
  offline:  ['연결 끊김 — 연결되면 맞춥니다', 'var(--red-light)'],
  held:     ['데이터 손실 방지 — 저장 보류', 'var(--red-light)'],
  error:    ['동기화 오류 — 다시 맞추는 중', 'var(--red-light)'],
  'load-failed': ['불러오기 실패', 'var(--red-light)']
};
// GM은 저장하는 것이 아니라 플레이어의 시트에 수정을 지시한다
var _SYNC_STATUS_GM = { synced: '적용됨', dirty: '지시 준비 중', saving: '지시 보내는 중...', retry: '지시 전달 실패 — 다시 보내는 중', held: '데이터 손실 방지 — 지시 보류' };
function _syncStatus(code) {
  var st = document.getElementById('save-status'), t = _SYNC_STATUS[code];
  if (t && typeof _isGM !== 'undefined' && _isGM && _SYNC_STATUS_GM[code]) t = [_SYNC_STATUS_GM[code], t[1]];
  if (st && t) { st.textContent = t[0]; st.style.color = t[1]; st.dataset.sync = code; }
}
function _syncFlash(text) {
  var st = document.getElementById('save-status'); if (!st) return;
  st.textContent = text; st.style.color = '#3498db';
  setTimeout(function () { if (st.textContent === text) _syncStatus(CharSync.state().status || 'synced'); }, 2000);
}

// ── 화면을 붙잡는 창 ──
// 저장이 오래 확인되지 않을 때, 문서를 불러오지 못했을 때, 전환 전에 저장을 마치는 동안.
function _syncBlock(info) {
  var el = document.getElementById('sync-block');
  // 붙잡는 동안에는 뒤의 시트를 키보드로도 건드릴 수 없게 한다
  ['header', 'app-layout'].forEach(function (id) { var n = document.getElementById(id); if (n) n.inert = !!info; });
  if (!info) { if (el) el.classList.add('hidden'); return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'sync-block'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'sync-block-title');
    el.className = 'pf-veil';
    el.innerHTML = '<div class="pf-dialog"><h3 class="pf-band" id="sync-block-title"></h3>' +
      '<div class="pf-dialog-body">' + (document.querySelector('#mini-loader .boot-dice-spin') ? document.querySelector('#mini-loader .boot-dice-spin').outerHTML : '') +
      '<p id="sync-block-msg"></p></div><div class="pf-dialog-foot sync-block-actions"></div></div>';
    document.body.appendChild(el);
  }
  var title = el.querySelector('#sync-block-title'), msg = el.querySelector('#sync-block-msg'), acts = el.querySelector('.sync-block-actions');
  var btns = [];
  if (info.kind === 'saving') {
    title.textContent = '서버에 저장하는 중';
    msg.textContent = '서버 응답이 늦어 저장을 아직 확인하지 못했습니다. 확인될 때까지 화면을 잠시 붙잡아 둡니다. (' + Math.round(info.elapsed / 1000) + '초)' +
      (info.canEscape ? ' 기다리지 않고 계속 써도, 연결되면 그동안 고친 내용을 서버본과 합칩니다.' : '');
    btns.push(['지금 다시 시도', function () { CharSync.retryNow(); }]);
    if (info.canEscape) btns.push(['연결 없이 계속 쓰기', function () { CharSync.escape(); }]);
  } else if (info.kind === 'flush') {
    title.textContent = '저장을 마치는 중';
    msg.textContent = '바꾼 내용을 서버에 올린 뒤 넘어갑니다.';
  } else if (info.kind === 'open-failed') {
    title.textContent = '캐릭터를 불러오지 못했습니다';
    msg.textContent = '서버에서 저장본을 받지 못했습니다. 저장본을 받기 전에는 고칠 수 없습니다(빈 화면이 저장본을 덮지 않게).' + (info.why ? ' ' + info.why : '');
    btns.push(['다시 시도', info.retry]);
  } else if (info.kind === 'apply-failed') {
    title.textContent = '받은 변경을 화면에 올리지 못했습니다';
    msg.textContent = '화면이 서버본과 다를 수 있습니다. 새로고침하면 서버본으로 다시 엽니다.';
    btns.push(['새로고침', function () { location.reload(); }]);
  }
  var sig = info.kind + '|' + btns.map(function (b) { return b[0]; }).join('|');
  if (acts.dataset.sig !== sig) {
    acts.dataset.sig = sig; acts.innerHTML = '';
    btns.forEach(function (b, i) { var bt = document.createElement('button'); bt.type = 'button'; bt.className = i ? 'pf-button' : 'pf-button primary'; bt.textContent = b[0]; bt.onclick = b[1]; acts.appendChild(bt); });
  }
  if (el.classList.contains('hidden') && document.activeElement && document.activeElement.blur) document.activeElement.blur();
  el.classList.remove('hidden');
}

// ── 지시를 적용하는 방법 ──
// 세는 값: 결과 값이 아니라 증감으로 보낸다(피해 10 → -10). 두 사람의 지시가 겹쳐도 둘 다 셈에 들어간다.
var _SYNC_COUNTERS = /^(hp\.(cur|temp)|shieldHpCur|currency\.(pp|gp|sp|cp)|fields\.xp|heroPoints|spell\.fpCur|divineFontUsed|innateSpellsUsed\..+|equip\.\*\.(qty|_used\..+)|containers\.\*\.items\.\*\.(qty|_used\..+))$/;
// 화면이 다시 계산하는 값: 겹쳐도 알릴 필요가 없다
var _SYNC_DERIVED = /^(hp\.max|profs\.|skillProfs\.|spell\.(fpMax|tradition|type)|spellSlots\.|cantripSlots|bonusSpellSlots|trainableSkillSlots|armor\.(ac|dex)|shield\.(ac|hard|hp)$|vision|size|fields\.speed|equip\.\*\.(_attachedTo)$|weapons\.\*\.(_fromEquip|_eq)$)/;
var _SYNC_TEXT = /^fields\.(notes|combatNotes|equipNotes)$/;
// ── 소지품의 식별 번호 ──
// 앱은 룬과 무기 카드가 붙은 물건을 순번(_attachedTo·_fromEquip)으로 가리킨다. 한쪽이 물건을 지우면 순번이 밀리므로,
// 저장본에는 물건마다 번호(_uid)를, 룬(_on)과 무기 카드(_eq)에는 가리키는 물건의 번호를 함께 적는다.
// 두 사람의 지시를 합친 뒤에는 번호를 보고 순번을 다시 매긴다(_syncRelink).
function _gearUids(equip, fresh) {      // fresh: 이 화면에서 새로 생긴 물건(무작위 번호). 아니면 순번으로 정해 어느 화면에서나 같게
  var seen = {};
  (equip || []).forEach(function (e, i) {
    if (!e || typeof e !== 'object') return;
    if (!e._uid || seen[e._uid]) { var u = fresh ? 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) : 'e' + i; while (seen[u]) u += 'x'; e._uid = u; }
    seen[e._uid] = 1;
  });
}
function _gearLinks(equip, weapons) {   // 순번 → 번호
  function uid(i) { return i != null && equip[i] ? equip[i]._uid : null; }
  (equip || []).forEach(function (e) { if (e && e._isRune) e._on = uid(e._attachedTo); });
  (weapons || []).forEach(function (w) { if (w && w._fromEquip != null) w._eq = uid(w._fromEquip); });
}
function _syncPrepare(o) { if (o && Array.isArray(o.equip)) { _gearUids(o.equip, false); _gearLinks(o.equip, o.weapons); } return o; }
function _syncRelink(o) {               // 번호 → 순번
  if (!Array.isArray(o.equip)) return;
  var at = {}; o.equip.forEach(function (e, i) { if (e && e._uid) at[e._uid] = i; });
  // 한쪽이 룬을 새기는 동안 다른 쪽이 그 물건을 가방에 넣었으면 룬도 가방 속 물건으로 보내고, 지웠으면 룬도 지운다. 둘이 같은 룬을 새겼으면 하나만 남긴다
  var bag = {}, cut = {}, gone = false;
  (o.containers || []).forEach(function (c) { ((c && c.items) || []).forEach(function (e) { if (e && e._uid) bag[e._uid] = e; }); });
  function twin(on, r) { var d = r._runeData || {}, k = on + '|' + (d.runeType === 'property' || !d.runeType ? (r._data || {}).id || r.name : d.runeType); if (cut[k]) return true; cut[k] = 1; return false; }
  Object.keys(bag).forEach(function (u) { (bag[u]._runes || []).forEach(function (r) { twin(u, r); }); });
  o.equip = o.equip.filter(function (e) {
    if (!e || !e._isRune || e._on == null) return true;
    if (at[e._on] !== undefined && !twin(e._on, e)) return true;
    if (at[e._on] === undefined && bag[e._on] && !twin(e._on, e)) { var c = Object.assign({}, e); delete c._attachedTo; delete c._on; bag[e._on]._runes = (bag[e._on]._runes || []).concat(c); }
    gone = true; return false;
  });
  if (gone) { at = {}; o.equip.forEach(function (e, i) { if (e && e._uid) at[e._uid] = i; }); }
  o.equip.forEach(function (e) { if (e && e._isRune && e._on !== undefined) e._attachedTo = e._on === null ? null : at[e._on]; });
  if (!Array.isArray(o.weapons)) return;
  var card = {};
  o.weapons = o.weapons.filter(function (w) {
    if (!w || !w._eq) return true;
    if (at[w._eq] === undefined || card[w._eq]) return false;      // 물건이 지워졌거나, 두 화면이 같은 물건의 카드를 따로 만들었다
    card[w._eq] = 1; w._fromEquip = at[w._eq]; return true;
  });
}
// 증감을 합친 결과가 범위를 벗어나면 다듬는다
function _syncTidy(o) {
  _syncRelink(o);
  function n(v) { v = parseInt(v); return isNaN(v) ? null : v; }
  function put(obj, k, v) { obj[k] = typeof obj[k] === 'string' ? String(v) : v; }
  if (o.hp) {
    var cur = n(o.hp.cur), max = n(o.hp.max), tmp = n(o.hp.temp);
    if (cur !== null && cur < 0) put(o.hp, 'cur', 0);
    if (cur !== null && max > 0 && cur > max) put(o.hp, 'cur', max);
    if (tmp !== null && tmp < 0) put(o.hp, 'temp', 0);
  }
  if (n(o.shieldHpCur) < 0) put(o, 'shieldHpCur', 0);
  if (n(o.heroPoints) !== null) put(o, 'heroPoints', Math.max(0, Math.min(3, n(o.heroPoints))));
  if (o.spell && n(o.spell.fpCur) !== null) put(o.spell, 'fpCur', Math.max(0, Math.min(3, n(o.spell.fpCur))));
  var c = o.currency;
  if (c && ['pp', 'gp', 'sp', 'cp'].some(function (k) { return n(c[k]) < 0; })) {      // 한 동전이 모자라면 전체 금액으로 다시 나눈다
    var t = Math.max(0, (n(c.pp) || 0) * 1000 + (n(c.gp) || 0) * 100 + (n(c.sp) || 0) * 10 + (n(c.cp) || 0));
    c.pp = 0; c.gp = Math.floor(t / 100); c.sp = Math.floor(t % 100 / 10); c.cp = t % 10;
  }
  return o;
}
// 적용하지 못한 지시 — 무엇이 빠졌는지 사용자가 확인할 때까지 남겨 둔다
var _SYNC_LABELS = [[/^hp\./, 'HP'], [/^conditions/, '상태 이상'], [/^(dying|wounded)/, '빈사와 부상'], [/^fields\.level/, '레벨'], [/^fields\.name/, '이름'], [/^fields\.\w*[nN]otes/, '메모'],
  [/^fields\./, '기본 정보'], [/^boosts/, '능력치 증강'], [/^(growth|plannedFeats|feats|coreChoices|classFeatureChoices|initialChoices|classSkillChoices)/, '성장 선택'],
  [/^selected(Class|Subclass)/, '클래스'], [/^selected/, '혈통과 배경'], [/^(spells|spellSlotsUsed|preparedSpells|signatureSpells|familiarSpells|spellbookMarks|extraCasters|rituals)/, '주문'],
  [/^weapons/, '무기'], [/^(equip|containers|formulas)/, '소지품'], [/^(armor|shield)/, '갑옷과 방패'], [/^pet/, '동료'], [/^(deity|divineFont|sanctification)/, '신격'], [/^portrait/, '초상화']];
function _syncLost(paths) {
  var names = [];
  (paths || []).forEach(function (p) { var l = _SYNC_LABELS.find(function (x) { return x[0].test(p); }); l = l ? l[1] : '기타'; if (names.indexOf(l) < 0) names.push(l); });
  var el = document.getElementById('sync-lost');
  if (!el) {
    el = document.createElement('div'); el.id = 'sync-lost'; el.setAttribute('role', 'alert');
    el.innerHTML = '<p></p><button type="button" class="pf-button small">확인</button>';
    el.querySelector('button').onclick = function () { el.remove(); };
    document.body.appendChild(el); el._names = [];
  }
  names.forEach(function (l) { if (el._names.indexOf(l) < 0) el._names.push(l); });
  el.querySelector('p').textContent = '같은 칸을 상대가 먼저 고쳐, 방금 바꾼 내용이 적용되지 않았습니다: ' + el._names.join(', ') + '. 지금 화면의 값을 확인하고 필요하면 다시 바꿔 주세요.';
}

const CharSync = CharSyncCore.create({
  ops: {
    counter: function (p) { return _SYNC_COUNTERS.test(p); },
    quiet: function (p) { return _SYNC_DERIVED.test(p); },
    text: function (p) { return _SYNC_TEXT.test(p); }
  },
  tidy: _syncTidy,
  prepare: _syncPrepare,
  collect: function () { return collectData(); },
  apply: _syncApply,
  canApply: _syncCanApply,
  activity: function () { return _userActs; },
  visible: function () { return document.visibilityState === 'visible'; },
  debounce: function (shared) { return shared ? 500 : 2000; },
  runTransaction: function (fn) { return firebase.firestore().runTransaction(fn); },
  serverTimestamp: function () { return firebase.firestore.FieldValue.serverTimestamp(); },
  richness: _charRichness,
  name: function (obj) { return (obj && obj.fields && obj.fields.name) || '이름 없음'; },
  onStatus: function (code) { _syncStatus(code); },
  onBlock: _syncBlock,
  onSaved: function (local) {
    // 내 슬롯을 저장한 것이면 슬롯 표시(이름·시간)를 바로 고친다
    if (local && typeof _refreshCurrentSlotMeta === 'function' && !(typeof _isGM !== 'undefined' && _isGM)) _refreshCurrentSlotMeta(local);
  },
  onNotice: function (code, info) {
    if (code === 'applied') _syncFlash(info.deleted ? '다른 곳에서 초기화됨' : '동기화됨');
    else if (code === 'healed') _syncFlash('어긋남을 찾아 다시 맞춤');
    else if (code === 'conflict') _syncLost(info.paths);
    else if (code === 'apply-failed') _syncBlock({ kind: 'apply-failed' });
    else if (code === 'denied' && typeof _onCharAccessDenied === 'function') _onCharAccessDenied();
  }
});

// 캐릭터 문서를 연다. 열려 있던 문서는 저장을 마친 뒤 닫는다(저장하지 못하면 물어본다).
//   o.shared  같이 쓰는 문서(세션)   o.extra  저장할 때 함께 적을 칸({sessionId})
//   o.before  이전 문서를 닫은 직후, 새 문서를 읽기 전에 부를 일   o.loader  'boot'(화면을 덮음) | 'mini'
// → Promise<boolean>  열렸으면 true
var _openSeq = 0;
function openCharacterDoc(uid, slotId, o) {
  o = o || {};
  var my = ++_openSeq;
  var big = o.loader === 'boot', show = function () { big ? _showBootLoading('open') : showMiniLoader(); }, hide = function () { big ? _hideBootLoading('open') : hideMiniLoader(); };
  var closing = Promise.resolve(true);
  if (CharSync.isOpen()) {
    // 저장이 금방 끝나면 창을 띄우지 않는다. 늦어질 때만 "저장을 마치는 중"으로 붙잡는다
    var slow = setTimeout(function () { _syncBlock({ kind: 'flush' }); }, 350);
    closing = CharSync.close({ flush: true, strict: true }).then(function (ok) {
      clearTimeout(slow); _syncBlock(null);
      if (ok) return true;
      return PFUI.confirm({ title: '저장 실패', text: '바꾼 내용을 서버에 저장하지 못했습니다.\n저장하지 않고 넘어갈까요? 취소하면 지금 캐릭터에 머뭅니다.', ok: '넘어가기', danger: true })
        .then(function (go) { return go ? CharSync.close().then(function () { return true; }) : false; });
    });
  }
  return closing.then(function (ok) {
    if (!ok || my !== _openSeq) return false;
    if (o.before) o.before();
    var ref = firebase.firestore().collection('users').doc(uid).collection(PF_COL.characters).doc(slotId);
    function attempt() {
      _syncBlock(null);
      show();
      return CharSync.open({ ref: ref, shared: !!o.shared, extra: o.extra || null }).then(function (r) {
        hide();
        return !(r && r.superseded);
      }, function (e) {
        hide(); _hideBootLoading('init');   // 안내 창이 보이게
        console.error('[openCharacterDoc]', e);
        if (my !== _openSeq) return false;
        var code = e && e.code, why = code === 'timeout' ? '서버 응답이 늦습니다.' : code === 'permission-denied' ? '이 캐릭터를 볼 권한이 없습니다.' : code === 'unavailable' ? '서버에 연결하지 못했습니다.' : '';
        return new Promise(function (res) { _syncBlock({ kind: 'open-failed', why: why, retry: function () { res(attempt()); } }); });
      });
    }
    return attempt();
  });
}

// 지금 열린 캐릭터를 비운다(사용자가 시킨 초기화). 밀린 저장은 버리고 문서를 닫은 뒤에 지운다
// — 열어 둔 채 지우면 밀려 있던 저장이 지운 문서를 되살릴 수 있다.
// 세션에 묶인 문서는 지우지 않고 내용만 비운다: 문서째 지우면 세션 연결(sessionId)도 사라져
// 플레이어가 세션에서 떨어지고 GM은 그 문서를 더 열 수 없게 된다.
// → Promise<boolean>  서버에서 비웠으면 true
function resetOpenCharacter() {
  var t = CharSync.target();
  if (!t) return Promise.resolve(false);
  var FV = firebase.firestore.FieldValue;
  return CharSync.close().then(function () {
    if (t.sessionId) return t.ref.update({ data: FV.delete(), name: FV.delete(), acks: FV.delete(), writer: 'reset', updatedAt: FV.serverTimestamp() });
    return t.ref.delete();
  }).then(function () { return true; });
}

function save() {
  if (typeof currentUser === 'undefined' || !currentUser) {
    const st = document.getElementById('save-status');
    if (st) { st.textContent = '로그인 필요'; st.style.color = '#e74c3c'; }
    return;
  }
  CharSync.touch();
}
// 지금 바로 저장(기다리던 저장을 당겨서). → Promise<boolean>
function autoSaveNow() {
  if (typeof currentUser === 'undefined' || !currentUser) { save(); return Promise.resolve(false); }
  return CharSync.flush();
}
// 사용자가 시킨 초기화·코어 삭제 — 내용이 크게 줄어도 저장한다(안 그러면 리로드 때 옛 캐릭터가 되살아난다).
function forceSaveNow() { return CharSync.flush({ allowDestructive: true }); }

// 화면을 떠날 때 밀린 저장을 바로 내보내고, 돌아오거나 연결이 돌아오면 서버본과 다시 대조한다
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') CharSync.flush(); else CharSync.wake();
});
window.addEventListener('pagehide', function () { CharSync.flush(); });
window.addEventListener('online', function () { CharSync.wake(); });

// 등급 칸의 저장 값. 계산 코어가 화면용으로 덮어 둔 칸이면 옛 빌더 코드가 남긴 값을 저장한다(저장본의 뜻 유지).
function _pv(id) {
  if (typeof PFBridge !== 'undefined') return PFBridge.savedRank(id);
  return document.getElementById(id)?.value;
}
function collectData() {
  (state.equip || []).forEach(_defaultHoldMode);
  _gearUids(state.equip, true); _gearLinks(state.equip, state.weapons);
  const data = {
    fields: {
      name: document.getElementById('f-name')?.value,
      level: document.getElementById('f-level')?.value,
      xp: document.getElementById('f-xp')?.value,
      age: document.getElementById('f-age')?.value,
      gender: document.getElementById('f-gender')?.value,
      notes: document.getElementById('f-notes')?.value,
      speed: document.getElementById('speed')?.value,
    },
    boosts: state.boosts,
    hp: {cur:document.getElementById('hp-cur')?.value, max:document.getElementById('hp-max')?.value, temp:document.getElementById('hp-temp')?.value},
    dying: document.getElementById('dying')?.value,
    wounded: document.getElementById('wounded')?.value,
    heroPoints: document.getElementById('hero-points')?.value,
    shieldHpCur: document.getElementById('shield-hp-cur')?.value,
    profs: {
      ac: _pv('prof-ac'),
      fort: _pv('prof-fort'),
      ref: _pv('prof-ref'),
      will: _pv('prof-will'),
      perc: _pv('prof-perc'),
      classdc: _pv('prof-classdc'),
      spatk: _pv('prof-spatk'),
      weaponSimple: _pv('prof-weapon-simple'),
      weaponMartial: _pv('prof-weapon-martial'),
      weaponAdvanced: _pv('prof-weapon-advanced'),
      weaponUnarmed: _pv('prof-weapon-unarmed'),
      armorLight: _pv('prof-armor-light'),
      armorMedium: _pv('prof-armor-medium'),
      armorHeavy: _pv('prof-armor-heavy'),
      armorUnarmored: _pv('prof-armor-unarmored'),
    },
    skillProfs: {}, loreNames: {},
    armor:  {name:document.getElementById('armor-name')?.value,  ac:document.getElementById('armor-ac')?.value,   dex:document.getElementById('armor-dex')?.value},
    shield: {name:document.getElementById('shield-name')?.value, ac:document.getElementById('shield-ac')?.value,  hard:document.getElementById('shield-hard')?.value, hp:document.getElementById('shield-hp')?.value},
    spell:  {tradition:document.getElementById('spell-tradition')?.value, type:document.getElementById('spell-type')?.value, fpCur:document.getElementById('fp-cur')?.value, fpMax:document.getElementById('fp-max')?.value},
    spellSlots: {},
    currency: {gp:parseInt(document.getElementById('cur-gp')?.value)||0, sp:parseInt(document.getElementById('cur-sp')?.value)||0, cp:parseInt(document.getElementById('cur-cp')?.value)||0, pp:parseInt(document.getElementById('cur-pp')?.value)||0},
    selectedClass:      state.selectedClass?.id      || null,
    selectedSubclass:   state.selectedSubclass?.id   || null,
    selectedAncestry:   state.selectedAncestry?.id   || null,
    selectedBackground: state.selectedBackground?.id || null,
    selectedHeritage:   state.selectedHeritage?.id   || null,
    weapons: state.weapons, equip: state.equip, containers: state.containers || [], formulas: state.formulas || [], languages: state.languages || [], pets: state.pets || [],
    petSheets: state.petSheets || {},
    spells: state.spells, spellSlotsUsed: state.spellSlotsUsed, cantripSlots: state.cantripSlots || 5, bonusSpellSlots: state.bonusSpellSlots || {},
    feats: state.feats, conditions: state.conditions,
    customLores: state.customLores || [],
    rituals: (state.rituals && state.rituals.length) ? state.rituals : undefined,   // 아는 의식(슬러그). 없으면 저장하지 않는다
    classSkillChoices: state.classSkillChoices || [],
    growth: state.growth,
    plannedFeats: state.plannedFeats || {},
    vision: state.vision || null,
    size: state.size || null,
    trainableSkillSlots: state.trainableSkillSlots || 0,
    armorPotency: state.armorPotency || 0,
    armorResilient: state.armorResilient || 0,
    armorStowed: state.armorStowed || false,
    armorMaterial: state.armorMaterial || null,
    armorBulkOverride: (state.armorBulkOverride != null ? state.armorBulkOverride : null),
    shieldStowed: state.shieldStowed || false,
    extraSpeeds: state.extraSpeeds || {},
    shieldRaised: state.shieldRaised || false,
    innateSpellsUsed: state.innateSpellsUsed || {},
    tempSkillTrained: state.tempSkillTrained || null,
    tempSkillExpert: state.tempSkillExpert || null,
    deity: state.deity || null,
    divineFont: state.divineFont || null,
    sanctification: state.sanctification || null,
    devotionSpell: state.devotionSpell || null,             // 챔피언 헌신 주문(리로드 소실 방지)
    championBlessing: state.championBlessing || null,       // 챔피언 헌신자의 축복(3레벨 택1)
    divineFontUsed: state.divineFontUsed || 0,
    bloodlineExemplar: state.bloodlineExemplar || null,   // 소서러 혈통 표본/원소/지니 유형 선택
    classFeatureChoices: state.classFeatureChoices || {}, // 클래스 특성 인라인 선택(자연의 목소리 등)
    signatureSpells: state.signatureSpells || {},
    spellbookMarks: state.spellbookMarks || {},
    familiarSpells: state.familiarSpells || null,
    preparedSpells: state.preparedSpells || null,
    initialChoices: state.initialChoices || null,
    extraCasters: state.extraCasters || {},   // 둘째 시전 항목(주문 시전 헌신)에 적은 주문과 사용 표시
    coreChoices: state.coreChoices || {},   // 앱이 따로 묻지 않던 선택(선택 필요 칸) — 계산 코어가 읽는다
    coreToggles: state.coreToggles || {},   // 켜고 끄는 효과
    portrait: state.portrait || null,
  };
  SKILLS.forEach(sk => {
    data.skillProfs[sk.id] = _pv('sk-prof-'+sk.id);
    // 지식 이름: 부여(출처 소유) 슬롯은 출처의 choice에서 재파생되므로 저장 안 함(로드 시 수동 오인 방지).
    //   수동 입력 슬롯만 저장.
    if (sk.isLore && !(state._loreSlotSource && state._loreSlotSource[sk.id])) data.loreNames[sk.id] = document.getElementById('lore-name-'+sk.id)?.value;
  });
  // 주문 슬롯은 새 객체에 담는다. (전에는 data.spellSlots 가 state.spellSlots 와 같은 객체여서, 저장할 때마다
  //  시전자가 아닌 캐릭터의 슬롯 값이 {max:{max:…}} 로 한 겹씩 깊어졌다 → 저장본이 계속 커짐)
  const _ssSrc = state.spellSlots || {}; data.spellSlots = {};
  const _ssNum = v => { let n = 0; while (v && typeof v === 'object' && n++ < 200) v = v.max; return parseInt(v) || 0; };
  for (let r=1; r<=10; r++) {
    // CLASS_SPELL_TABLE 기반 클래스는 state 값 그대로 저장 (숫자)
    const hasAutoSlots = typeof getClassSpellData === 'function' && getClassSpellData();
    if (hasAutoSlots) {
      data.spellSlots[r] = _ssNum(_ssSrc[r]);
    } else {
      data.spellSlots[r] = { max: _ssNum(_ssSrc[r]), checks: [] };
    }
  }
  return data;
}

// ── slug 디커플링: 이름 키 주문 저장소를 slug로 정규화 (번역 편집 안전화) ──
// 대상: growth[*].spells / growth[*].familiarSpells / signatureSpells / familiarSpells / preparedSpells.
// 미해소 값은 원문 유지(graceful). 표시는 렌더 시 spellDisplay로 재해소.
function _slugArr(a) { if (!Array.isArray(a)) return a; return a.map(x => x ? (typeof spellSlug === 'function' ? spellSlug(x) : x) : x); }
function _migrateGrowthStoresToSlug() {
  if (typeof spellSlug !== 'function' || !state.growth) return;
  for (const lv in state.growth) {
    const g = state.growth[lv]; if (!g) continue;
    if (g.spells) for (const k in g.spells) g.spells[k] = _slugArr(g.spells[k]);
    if (g.familiarSpells) {
      const gf = g.familiarSpells;
      for (const k in gf) {
        if (k === 'free') { // free = [{name,rank}|slug] → [{id,rank}]
          gf.free = (gf.free || []).map(e => {
            if (!e) return e;
            if (typeof e === 'object') return { id: spellSlug(e.id || e.name), rank: e.rank };
            return { id: spellSlug(e), rank: 0 };
          });
        } else gf[k] = _slugArr(gf[k]);
      }
    }
  }
}
function _migrateDerivedSpellStoresToSlug() {
  if (typeof spellSlug !== 'function') return;
  if (state.signatureSpells) for (const r in state.signatureSpells) { const v = state.signatureSpells[r]; if (v) state.signatureSpells[r] = spellSlug(v); }
  for (const store of [state.familiarSpells, state.preparedSpells]) {
    if (!store) continue;
    for (const k in store) if (Array.isArray(store[k])) store[k] = _slugArr(store[k]);
  }
}

// 로드 시 skillProfs에는 출처기반으로 '재파생되는' 기술 숙련(클래스 고정/선택, 신격 기술, 배경 선택기술,
// 성장 훈련/향상)이 baked돼 있음 → 걷어내서 recalcAll이 prevRank=0에서 clean 재파생하도록.
// 안 걷어내면 ①향상이 이중적용(+2 두 번) ②훈련/부여 prevRank가 stale(2)가 돼 로드 후 신격 변경·클래스 선택
// 변경·성장 슬롯 제거 시 유령 잔존(특히 신격은 reset 경로가 없어 치명적). 구/신 저장본 동일 취급(플래그 불필요).
// ⚠ state.growth·selectedClass·deity·initialChoices 로드 후, applyClassFeatures(→recalcAll) 전에 호출할 것.
// ⚠ 무기 숙련(prof-weapon-*)은 클래스 진행표(비재파생)와 공유하므로 strip 대상에서 제외 — 신격 무기숙련은
//    현행 유지(로드 후 신격 무기변경은 희소). 유산/배경고정/재주 기술도 기존 동작 보존(변경 시 각자 reset 존재).
function _stripDerivedSkillProfs() {
  const g = state.growth || {};
  const rankOf = id => parseInt(document.getElementById('sk-prof-' + id)?.value || 0);
  const setRank = (id, v) => { const el = document.getElementById('sk-prof-' + id); if (el) el.value = String(v); };
  const toId = n => (typeof skillNameToId === 'function' ? skillNameToId(n) : null);
  // 향상 strip (레벨마다 -2). 재파생이 정확히 되돌림.
  Object.keys(g).forEach(lv => {
    const inc = g[lv] && g[lv].skillIncrease;
    if (inc && rankOf(inc) > 0) setRank(inc, Math.max(0, rankOf(inc) - 2));
  });
  // 재파생되는 '트레인드 기술' 부여를 0으로 걷어냄(위 대상만).
  const ids = new Set();
  const cls = state.selectedClass;
  if (cls) (cls.fixed_skills || []).forEach(i => { if (i) ids.add(i); });
  ((state.initialChoices && state.initialChoices.class && state.initialChoices.class.chosenFixedSkills) || [])
    .forEach(n => { const i = toId(n); if (i) ids.add(i); });
  if (cls && cls.deity_skill && state.deity && typeof _getDeity === 'function') {
    const d = _getDeity(state.deity); if (d && d.skill) ids.add(d.skill);
  }
  const bgc = state.initialChoices && state.initialChoices.background && state.initialChoices.background.choiceSkill;
  if (bgc) ids.add(bgc);
  ((g[1] && g[1].skillTraining) || []).forEach(i => { if (i) ids.add(i); });
  ids.forEach(id => setRank(id, 0));
}

// 들기 상태가 없는 물건의 기본값. 불러올 때와 저장할 때 같은 규칙을 쓴다(화면마다 달라지지 않게).
// 기본값 = 'carried'(휴대, 정상 표시). 옛 _equipped 는 _holdMode 로 옮긴다.
function _defaultHoldMode(e) {
  if (!e || typeof e !== 'object') return;
  if (e._holdMode === undefined && e._equipped) e._holdMode = e._type === 'armor' ? 'worn' : 'one';
  if (!e._holdMode) e._holdMode = 'carried';
}

// 저장본의 글은 설명처럼 태그가 섞인 채 화면에 들어간다. 남이 만든 저장본(세션에서 GM이 여는 플레이어 시트, 받은 변경, 받은 파일)에
// 스크립트를 부르는 태그나 속성이 들어 있으면 떼어 낸다. 자료에 쓰이는 태그와 속성만 있는 글은 한 글자도 바꾸지 않는다.
const _TEXT_DROP = new Set('script style iframe frame frameset object embed applet svg math img image video audio source track picture link meta base form input textarea select option button template noscript canvas dialog slot portal marquee'.split(' '));
const _TEXT_ATTR = /^(class|title|rowspan|colspan|border|start|data-[\w-]+)$/;
function _cleanText(s) {
  if (s.indexOf('<') < 0) return s;
  const box = document.createElement('template');
  box.innerHTML = s;
  let changed = false;
  for (const el of Array.from(box.content.querySelectorAll('*'))) {
    if (!el.isConnected && !box.content.contains(el)) continue;   // 이미 부모째 떼어 낸 것
    if (_TEXT_DROP.has(el.localName) || el.namespaceURI !== 'http://www.w3.org/1999/xhtml') { el.remove(); changed = true; continue; }
    if (el.localName === 'a') { el.replaceWith(...el.childNodes); changed = true; continue; }   // 링크는 글만 남긴다
    for (const a of Array.from(el.attributes)) {
      const ok = _TEXT_ATTR.test(a.name) || (a.name === 'style' && !/url\s*\(|expression|@import|position\s*:|behavior/i.test(a.value));
      if (!ok) { el.removeAttribute(a.name); changed = true; }
    }
  }
  return changed ? box.innerHTML : s;
}
function _cleanSaveText(o, depth) {
  if (!o || typeof o !== 'object' || (depth || 0) > 12) return;
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (typeof v === 'string') { if (k !== 'notes' && v.indexOf('<') >= 0 && !/^data:image\//.test(v)) o[k] = _cleanText(v); }   // 메모는 글 칸에만 들어가므로 적은 그대로 둔다
    else if (v && typeof v === 'object') _cleanSaveText(v, (depth || 0) + 1);
  }
}

let _loadError = null;   // 마지막 불러오기에서 난 오류. 있으면 화면에는 저장본의 일부만 올라가 있다
function loadData(d) {
  if (!d) return;
  // 로딩 게이트: 카탈로그(혈통/배경/클래스/신격/장비/주문/재주 등) 미준비면 준비 후 재실행.
  // (복원이 FVTT 카탈로그로 state 객체를 재구성 — 레거시 폴백 없이 안전하게)
  if (typeof _ensureAllCatalogs === 'function' && typeof catalogsReady === 'function' && !catalogsReady()) {
    _ensureAllCatalogs().then(() => loadData(d));
    return;
  }
  const wasLoadComplete = _loadComplete;
  try {
    if (!d) return;
    // 로드 중 자동저장 방지
    _loadComplete = false;
    _loadError = null;
    _cleanSaveText(d);
    // 깨진 목록 손질: 배열이 아니면 빈 목록으로, 빈 원소는 빼고 (화면을 그리는 쪽은 온전한 목록만 받는다)
    for (const k of ['weapons', 'equip', 'containers', 'formulas', 'languages', 'pets', 'customLores']) {
      if (d[k] == null) continue;
      if (!Array.isArray(d[k])) d[k] = []; else if (d[k].includes(null)) d[k] = d[k].filter(x => x != null);
    }
    if (d.conditions && (typeof d.conditions !== 'object' || Array.isArray(d.conditions))) d.conditions = {};   // 이름 → 수치 객체
    const list = a => !Array.isArray(a) ? [] : a.includes(null) ? a.filter(x => x != null) : a;
    if (d.containers) d.containers = d.containers.filter(c => typeof c === 'object');
    (d.containers || []).forEach(c => { c.items = list(c.items); });
    (d.equip || []).forEach(e => { if (e && e._spells != null) e._spells = list(e._spells); });
    // 재주와 주문도 갈래마다 목록이다. 빈 원소가 하나라도 있으면 계산이 멈춰 수치가 모두 비었다
    for (const k of ['feats', 'spells']) {
      if (d[k] == null) continue;
      if (typeof d[k] !== 'object' || Array.isArray(d[k])) { d[k] = {}; continue; }
      for (const c of Object.keys(d[k])) d[k][c] = list(d[k][c]);
    }
    if (d.boosts) for (const k in d.boosts) if (k !== 'cls' && !Array.isArray(d.boosts[k])) d.boosts[k] = [];
    if (d.boosts && d.boosts.cls != null && typeof d.boosts.cls !== 'string') d.boosts.cls = null;

    // Fields
    if (d.boosts) {
      Object.assign(state.boosts, d.boosts);
    }
    state.portrait = (typeof d.portrait === 'string' && /^data:image\//.test(d.portrait)) ? d.portrait : null;   // 초상은 올린 그림(data:)만 받는다. 받은 파일에 바깥 주소가 적혀 있으면 열 때 그 주소로 요청이 나간다
    state.plannedFeats = d.plannedFeats || {};
    state.coreChoices = (d.coreChoices && typeof d.coreChoices === 'object') ? { ...d.coreChoices } : {};
    state.extraCasters = (d.extraCasters && typeof d.extraCasters === 'object') ? d.extraCasters : {};
    state.coreToggles = (d.coreToggles && typeof d.coreToggles === 'object') ? d.coreToggles : {};
    if (typeof renderPortrait === 'function') renderPortrait();
    for (const field of ['age','gender']) {
      const input = document.getElementById('f-'+field);
      if (input) input.value = d.fields?.[field] ?? '';
    }
    if (d.fields) {
      ['name','level','xp','notes','speed'].forEach(f => {
        const el = document.getElementById('f-'+f) || document.getElementById(f);
        if (el && d.fields[f] !== undefined) el.value = d.fields[f];
      });
      // 옛 저장본의 전투 메모·장비 메모는 칸이 없어졌다: 글을 잃지 않게 메모 뒤에 붙인다(다음 저장부터 메모 하나로 남는다)
      const memo = document.getElementById('f-notes');
      for (const [k, label] of [['combatNotes', '전투 메모'], ['equipNotes', '장비 메모']]) {
        const t = String(d.fields[k] || '').trim();
        if (t && memo && !memo.value.includes(t)) memo.value = (memo.value ? memo.value.trimEnd() + '\n\n' : '') + label + ': ' + t;
      }
      if (d.fields.speed) document.getElementById('speed').value = d.fields.speed;
    }
    // Attrs: now calculated from boosts (no direct attr input)
    // HP
    if (d.hp) {
      ['cur','max','temp'].forEach(t => {
        if (d.hp[t]!==undefined) document.getElementById('hp-'+t).value = d.hp[t];
      });
      // HP max는 항상 recalcAll → updateHP()에서 재계산
      // 현재 HP만 로드값 유지
    }
    if (d.dying !== undefined) document.getElementById('dying').value = d.dying;
    if (d.wounded !== undefined) document.getElementById('wounded').value = d.wounded;
    if (d.heroPoints !== undefined) { document.getElementById('hero-points').value = d.heroPoints; loadHeroPoints(d.heroPoints); }
    if (d.shieldHpCur !== undefined && document.getElementById('shield-hp-cur')) document.getElementById('shield-hp-cur').value = d.shieldHpCur;

    // Profs
    if (d.profs) {
      ['ac','fort','ref','will','perc','classdc','spatk'].forEach(p => {
        const el = document.getElementById('prof-'+p);
        if (el && d.profs[p] !== undefined) el.value = d.profs[p];
      });
      // Weapon proficiencies
      const wpMap = {weaponSimple:'simple',weaponMartial:'martial',weaponAdvanced:'advanced',weaponUnarmed:'unarmed'};
      for (const [key,cat] of Object.entries(wpMap)) {
        if (d.profs[key] !== undefined) {
          const el = document.getElementById('prof-weapon-'+cat);
          if (el) el.value = d.profs[key];
        }
      }
      initWeaponProfBadges();
      // Armor proficiencies
      const apMap = {armorLight:'light',armorMedium:'medium',armorHeavy:'heavy',armorUnarmored:'unarmored'};
      for (const [key,cat] of Object.entries(apMap)) {
        if (d.profs[key] !== undefined) {
          const el = document.getElementById('prof-armor-'+cat);
          if (el) el.value = d.profs[key];
        }
      }
      initArmorProfBadges();
      if (typeof syncAllTeml === 'function') syncAllTeml();
    }
    // Skills
    if (d.skillProfs) {
      SKILLS.forEach(sk => {
        if (d.skillProfs[sk.id] !== undefined) {
          const el = document.getElementById('sk-prof-'+sk.id);
          if (el) el.value = d.skillProfs[sk.id];
        }
        if (sk.isLore && d.loreNames?.[sk.id]) {
          const el = document.getElementById('lore-name-'+sk.id);
          if (el) el.value = d.loreNames[sk.id];
        }
      });
    }
    // Armor/Shield
    if (d.armor) {
      ['name','ac','dex'].forEach(k => {
        const el = document.getElementById('armor-'+k);
        if (el && d.armor[k] !== undefined) el.value = d.armor[k];
      });
    }
    if (d.shield) {
      ['name','ac','hard','hp'].forEach(k => {
        const el = document.getElementById('shield-'+k);
        if (el && d.shield[k] !== undefined) el.value = d.shield[k];
      });
    }
    // Armor/Shield state
    if (d.armorPotency !== undefined) state.armorPotency = d.armorPotency;
    if (d.armorResilient !== undefined) state.armorResilient = d.armorResilient;
    if (d.armorStowed !== undefined) state.armorStowed = d.armorStowed;
    state.armorMaterial = (d.armorMaterial !== undefined) ? d.armorMaterial : null;
    state.armorBulkOverride = (d.armorBulkOverride !== undefined) ? d.armorBulkOverride : null;
    if (d.shieldStowed !== undefined) state.shieldStowed = d.shieldStowed;
    renderArmorCard();
    renderShieldCard();
    // Spell
    if (d.spell) {
      ['tradition','type'].forEach(k => {
        const el = document.getElementById('spell-'+k);
        if (el && d.spell[k] !== undefined) el.value = d.spell[k];
      });
      if (d.spell.fpCur !== undefined) document.getElementById('fp-cur').value = d.spell.fpCur;
      if (d.spell.fpMax !== undefined) document.getElementById('fp-max').value = d.spell.fpMax;
    }
    // Currency
    if (d.currency) {
      ['gp','sp','cp','pp'].forEach(c => {
        const el = document.getElementById('cur-'+c);
        if (el && d.currency[c] !== undefined) el.value = parseInt(d.currency[c]) || 0;  // 앞자리 0 제거
      });
    }
    // State objects
    if (d.selectedClass) {
      state.selectedClass = (typeof PF2eClass !== 'undefined' && PF2eClass.getClassLegacy(d.selectedClass)) || null;
    }
    if (d.selectedSubclass) {
      try { if (d.selectedSubclass && PF2eClass.reviveSubclass) PF2eClass.reviveSubclass(d.selectedSubclass, d.selectedClass); } catch (e) { console.warn('[닫힌 책 하위 클래스]', e); }
      state.selectedSubclass = SUBCLASS_DB.find(s=>s.id===d.selectedSubclass)||null;
    }
    if (d.selectedAncestry) {
      state.selectedAncestry = (typeof PF2eAnc !== 'undefined' && PF2eAnc.getAncestryLegacy(d.selectedAncestry)) || null;
    }
    if (d.selectedBackground) {
      state.selectedBackground = (typeof PF2eBg !== 'undefined' && PF2eBg.getBackgroundLegacy(d.selectedBackground)) || null;
    }
    if (d.selectedHeritage) {
      state.selectedHeritage = (typeof PF2eAnc !== 'undefined' && PF2eAnc.getHeritageLegacy(d.selectedHeritage)) || null;
    }
    if (d.weapons) { state.weapons = d.weapons; renderWeapons(); }
    if (d.equip) {
      d.equip.forEach(_defaultHoldMode);
      _syncPrepare(d);
      state.equip = d.equip;
      // 구 누적 버그(v0.319 이전) 유령 무기/갑옷/방패 정리 — UI에 안 뜨는 인스턴스가 부피만 먹어 봉인 유발. 멱등.
      if (typeof _purgeGhostGear === 'function') { const _g = _purgeGhostGear(); if (_g && typeof renderWeapons === 'function') renderWeapons(); }
      renderEquip();
    }
    if (d.containers) { state.containers = d.containers; if (typeof renderContainers === 'function') renderContainers(); }
    if (d.formulas) { state.formulas = d.formulas; if (typeof renderFormulas === 'function') renderFormulas(); }
    if (d.languages) {
      // v526~: 한글 이름 → id 마이그레이션 (LANGUAGES.name_ko 매칭)
      state.languages = d.languages.map(l => {
        const found = (typeof getLanguage === 'function') ? getLanguage(l) : null;
        return found ? found.id : l;
      });
      if (typeof renderLanguages === 'function') renderLanguages();
    }
    state.petSheets = d.petSheets || {};
    state.pets = Array.isArray(d.pets) ? d.pets : [];
    if (typeof renderPets === 'function') renderPets();
    if (d.extraSpeeds) state.extraSpeeds = d.extraSpeeds;
    if (d.shieldRaised) state.shieldRaised = d.shieldRaised;
    state.rituals = Array.isArray(d.rituals) ? d.rituals.filter(x => typeof x === 'string') : [];
    if (typeof renderRituals === 'function') renderRituals();
    if (d.spells) {
      state.spells = d.spells;
      // 배열 필드 보장 (이전 저장 호환)
      if (!state.spells.cantrip) state.spells.cantrip = [];
      if (!state.spells.known) state.spells.known = [];
      if (!state.spells.focus) state.spells.focus = [];
      if (!state.spells.innate) state.spells.innate = [];
      // v524~: id 마이그레이션. v0.25~: slug 정규화 + 표시명(name_ko) 재해소
      // → 저장 키는 slug(id), name은 현재 번역으로 재파생(번역 편집이 매칭에 영향 0).
      for (const k of ['cantrip','known','focus','innate']) {
        for (const it of state.spells[k]) {
          if (!it || !(it.id || it.name)) continue;
          const sp = (typeof getSpell === 'function') ? getSpell(it.id || it.name) : null;
          if (sp) { it.id = sp.id; it.name = sp.name_ko || sp.name_en || it.name; }
        }
      }
    }
    if (d.spellSlots) {
      state.spellSlots = {};
      // 이전 저장 형식({max,checks}) → 숫자로 정규화
      for (let r = 1; r <= 10; r++) {
        const v = d.spellSlots[r];
        if (v && typeof v === 'object' && v.max !== undefined) {
          { let m = v.max, n = 0; while (m && typeof m === 'object' && n++ < 200) m = m.max; state.spellSlots[r] = parseInt(m) || 0; }   // 옛 저장본의 겹겹이 쌓인 값도 풀어 읽는다
        } else {
          state.spellSlots[r] = parseInt(v) || 0;
        }
      }
    }
    if (d.spellSlotsUsed) state.spellSlotsUsed = d.spellSlotsUsed;
    if (d.cantripSlots) state.cantripSlots = d.cantripSlots;
    state.bonusSpellSlots = d.bonusSpellSlots || {};
    state.customLores = Array.isArray(d.customLores) ? d.customLores : [];   // 커스텀 지식(부여 지식은 출처에서 재파생)
    // 구버전의 일반 선택 칸과 전용 칸이 겹쳤을 때는 계산에 실제 쓰이던 유효한 답을 유지한다.
    const cls = state.selectedClass;
    const savedSkills = Array.isArray(d.classSkillChoices) ? d.classSkillChoices : [];
    const oldAnswers = { ...state.coreChoices[cls?.id] };
    state.classSkillChoices = (cls?.choice_skill_groups || []).map((group, i) => {
      const flag = cls.choice_skill_flags?.[i];
      const prior = flag && oldAnswers[flag];
      if (flag) delete oldAnswers[flag];
      if (group.includes(prior)) return prior;
      return group.includes(savedSkills[i]) ? savedSkills[i] : null;
    });
    if (cls?.choice_skill_groups?.length && state.coreChoices[cls.id]) {
      if (Object.keys(oldAnswers).length) state.coreChoices[cls.id] = oldAnswers;
      else delete state.coreChoices[cls.id];
    }
    renderSpells();
    if (d.feats) {
      state.feats = d.feats;
      // 배열 필드 보장
      ['special','ancestry','class','general','skill','archetype','other'].forEach(k => {
        if (!state.feats[k]) state.feats[k] = [];
      });
      // 유령 재주 정리: growth에 대응되지 않는 비-자동/비-부여 재주 제거.
      // ⚠ growth는 이름/슬러그/개명본이 섞일 수 있음(FVTT 단일소스 이행 후 name_ko 개명 포함) →
      //    name·id·slug 3중 매칭으로 판정(하나라도 맞으면 유지). 이름만 비교하면 slug-growth가
      //    실제 재주를 전부 삭제함(회귀 사고). featSlug로 양측을 slug 정규화해 비교.
      if (d.growth) {
        const growthRefs = new Set();
        Object.values(d.growth).forEach(g => {
          if (!g || typeof g !== 'object') return;
          Object.entries(g).forEach(([k,v]) => {
            if (typeof v === 'string' && k !== 'skillIncrease' && k !== 'skillTraining') {
              growthRefs.add(v);
              if (typeof featSlug === 'function') { try { const sl = featSlug(v); if (sl) growthRefs.add(sl); } catch (e) {} }
            }
          });
        });
        ['ancestry','class','general','skill','archetype','other'].forEach(cat => {
          const arr = state.feats[cat];
          for (let i = arr.length - 1; i >= 0; i--) {
            const f = arr[i];
            if (!f?.name || f._auto || f._grantedBy) continue;
            let keep = growthRefs.has(f.name) || (f.id && growthRefs.has(f.id));
            if (!keep && typeof featSlug === 'function') { try { const sl = featSlug(f.id || f.name); if (sl && growthRefs.has(sl)) keep = true; } catch (e) {} }
            if (!keep) arr.splice(i, 1);
          }
        });
      }
      // 중복 재주 정리: 같은 이름+레벨의 재주 제거 (repeatable 포함)
      Object.keys(state.feats).forEach(cat => {
        const arr = state.feats[cat];
        const seen = new Set();
        for (let i = arr.length - 1; i >= 0; i--) {
          const f = arr[i];
          if (!f?.name) continue;
          // dedup 키 = slug(있으면) 기준 — 이름 표기 불일치에도 견고. 미해소 시 이름 폴백.
          const _s = (typeof featSlug === 'function') ? featSlug(f) : null;
          const key = (_s || f.name) + '|' + (f.level||1) + '|' + (f._grantedBy||'');
          if (seen.has(key)) { arr.splice(i, 1); continue; }
          seen.add(key);
        }
      });
      // v524~: id 마이그레이션 (id 없는 항목에 FEAT_DB lookup으로 자동 부여)
      // archetype 재주는 name_ko가 "한글 (English)" 형식이라 전체 매칭 우선,
      // 일반 카테고리는 한글만 들어있어 split 후 매칭으로 폴백
      Object.keys(state.feats).forEach(cat => {
        for (const it of state.feats[cat]) {
          if (!it || it.id || !it.name) continue;
          let fd = (typeof getFeat === 'function') ? getFeat(it.name) : null;
          if (!fd && typeof getFeat === 'function') {
            const nameKo = it.name.split(' (')[0].trim();
            fd = getFeat(nameKo);
          }
          if (fd) it.id = fd.id;
          // v0.25~: id 확정 시 표시명 재파생(번역 편집 반영). 아키타입은 name_ko가 "한글 (English)" 형식 유지.
          if (fd && fd.name_ko) it.name = fd.name_ko;
        }
      });
      renderFeats();
    }
    if (d.growth) { state.growth = d.growth; }
    _migrateGrowthStoresToSlug(); // 동기화 전에 growth를 slug로 정규화 → sync가 slug로 파생
    // initialChoices(선택형 고정기술 등)를 strip 전에 복원해야 함 — 아래 strip이 chosenFixedSkills를 참조.
    if (d.initialChoices) state.initialChoices = d.initialChoices;
    // 재파생 대상 기술 숙련(클래스/신격/배경선택/성장)을 skillProfs에서 걷어냄 → recalcAll이 clean 재파생.
    _stripDerivedSkillProfs();
    syncLevelPlan();   // 다른 곳에서 레벨이 오른 저장이면 계획한 증강과 기술 증가를 옮긴다
    applyClassFeatures();
    if (typeof syncGrowthSpellsToState === 'function') syncGrowthSpellsToState();
    if (typeof syncFamiliarSpellsToState === 'function') syncFamiliarSpellsToState();
    renderGrowthPlan();
    if (d.conditions) {
      state.conditions = d.conditions;
      // 상태 키 마이그레이션: 구 조건명(여러 세대) → slug → 현재 CONDITIONS_DATA 이름으로 정규화.
      // (state.conditions는 현재 한글명 키 — 이름이 또 개명돼도 slug로 현재명 해소, 구 역방향맵 폐기.)
      const _condAlias = {
        '서투름':'clumsy', '약화':'enfeebled', '메스꺼움':'sickened',
        '혼미':'stupefied', '현기증':'stupefied', '쇠약':'drained', '탈진':'drained',
        '의식불명':'unconscious', '행동감소':'slowed', '고정됨':'immobilized', '고정':'immobilized',
        '방어불가':'off-guard', '발묶임':'off-guard', '속박됨':'restrained', '구속':'restrained',
        '매혹됨':'charmed', '은폐됨':'concealed',
        // 2026-12-22 용어 확정 전 이름
        '눈멈':'blinded', '둔함':'clumsy', '구역질':'sickened', '멍함':'stupefied', '생명력 고갈':'drained',
        '약화됨':'enfeebled', '지배됨':'controlled', '귀먹음':'deafened', '파손됨':'broken', '도움':'helpful'
      };
      const _cName = (typeof _condName === 'function') ? _condName : (s => s);
      for (const [old, slug] of Object.entries(_condAlias)) {
        if (state.conditions[old] !== undefined) {
          const cur = _cName(slug);
          if (cur && cur !== old) { state.conditions[cur] = state.conditions[old]; delete state.conditions[old]; }
        }
      }
      // 값을 복원 후 buildConditions 다시 실행
      buildConditions();
    }
    // Restore extra state fields
    if (d.vision) {
      // v526~: 한글 → enum 마이그레이션
      const _vMig = {'없음':'none','저조도 시야':'low-light','암흑 시야':'darkvision','상위 암흑 시야':'greater-darkvision','저광 시야':'low-light','암시야':'darkvision','상위 암시야':'greater-darkvision','상급 암시야':'greater-darkvision'};  // 옛 표기도 읽는다
      state.vision = _vMig[d.vision] || d.vision;
    }
    if (d.size) state.size = d.size;
    if (d.trainableSkillSlots !== undefined) state.trainableSkillSlots = d.trainableSkillSlots;
    // Class-specific choices
    if (d.innateSpellsUsed) state.innateSpellsUsed = d.innateSpellsUsed;
    if (d.tempSkillTrained) state.tempSkillTrained = d.tempSkillTrained;
    if (d.tempSkillExpert) state.tempSkillExpert = d.tempSkillExpert;
    if (d.deity) {
      state.deity = d.deity;
      // 선호 무기 복원 — 신격 카탈로그(FVTT 478) 단일 소스
      const dty = (typeof _getDeity === 'function') ? _getDeity(d.deity) : null;
      if (dty) state._deityWeapon = dty.weapon;
    }
    if (d.divineFont) state.divineFont = d.divineFont;
    if (d.sanctification) state.sanctification = d.sanctification;
    if (d.devotionSpell) state.devotionSpell = d.devotionSpell;
    if (d.championBlessing) state.championBlessing = d.championBlessing;
    if (d.divineFontUsed !== undefined) state.divineFontUsed = d.divineFontUsed;
    if (d.bloodlineExemplar) state.bloodlineExemplar = d.bloodlineExemplar;
    if (d.classFeatureChoices) state.classFeatureChoices = d.classFeatureChoices;
    if (d.signatureSpells) state.signatureSpells = d.signatureSpells;
    state.spellbookMarks = d.spellbookMarks || {};
    if (d.familiarSpells) state.familiarSpells = d.familiarSpells;
    if (d.preparedSpells) state.preparedSpells = d.preparedSpells;
    // v0.26~: 파생 주문 저장소(signature/familiar/prepared)도 slug로 정규화.
    // (familiarSpells는 위 sync가 growth에서 slug로 재구축하지만, 저장본 우선 로드 케이스도 커버)
    _migrateDerivedSpellStoresToSlug();
    // initialChoices는 위(growth strip 직전)에서 이미 복원됨.
  } catch(e) { _loadError = e; console.error('[저장본 불러오기]', e); }
  // 로드 완료 — 자동저장 복원
  _loadComplete = wasLoadComplete;
}

// 시트가 넓으면 빌드와 판정 목록은 탭 바깥에서 계속 보인다.
const sheetNarrow = window.matchMedia('(max-width:900px)');
function _isNarrowLayout() { return sheetNarrow.matches; }

// 목록을 비웠다가 다시 그리는 동안 사파리는 스크롤을 맨 위로 당긴다. 그리기 전 위치를 기억했다가 되돌린다.
function _scrollMark() {
  const at = ['right-content', 'sidebar', 'sheet-checks', 'sheet-skills'].map(id => document.getElementById(id)).filter(Boolean).map(n => [n, n.scrollTop]);
  return () => at.forEach(([n, y]) => { if (y && n.scrollTop !== y) n.scrollTop = y; });
}

function switchTab(id) {
  if (id === 'info') id = 'about';
  if (!_isNarrowLayout() && (id === 'growth' || id === 'skills')) id = 'weapons';
  const content = document.getElementById('right-content');
  const tabs = document.getElementById('right-tabs');
  const prev = tabs.querySelector('.active')?.dataset.tab;
  tabs.querySelectorAll('.tab').forEach(t => {
    const active = t.dataset.tab === id;
    t.classList.toggle('active', active);
    t.setAttribute('aria-pressed', String(active));
  });
  content.querySelectorAll(':scope > .panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + id));
  document.getElementById('sidebar').classList.toggle('mobile-active', id === 'growth');
  if (prev !== id) {
    content.scrollTop = 0;
    if (_isNarrowLayout()) window.scrollTo(0, 0);
  }
  const active = tabs.querySelector('.active');
  if (active && active.offsetWidth) {
    const dx = active.getBoundingClientRect().left - tabs.getBoundingClientRect().left;
    if (_isNarrowLayout()) {
      // 양 끝 탭을 누르면 다음 탭까지 드러낸다. 이름이 반쯤 잘리지 않도록 칸 단위로 옮긴다.
      const style = getComputedStyle(tabs);
      const pad = parseFloat(style.paddingLeft) || 0;
      const step = active.getBoundingClientRect().width + (parseFloat(style.columnGap) || 0);
      if (dx <= pad + 1 || dx + active.offsetWidth >= tabs.clientWidth - pad - 1) {
        const center = tabs.scrollLeft + dx + (active.offsetWidth - tabs.clientWidth)/2;
        tabs.scrollLeft = Math.round(center / step) * step;
      }
    } else if (dx < 0 || dx + active.offsetWidth > tabs.clientWidth) {
      tabs.scrollLeft += dx + (active.offsetWidth - tabs.clientWidth) / 2;
    }
  }
  if (id === 'pets') renderPets();
  if (id === 'actions') renderActions();
  if (id === 'about' && _isNarrowLayout()) DesktopSheet.pending();
  if (id === 'feats') renderFeats();
}

(function initSheetLayout() {
  const layout = document.getElementById('app-layout');
  const toggle = document.getElementById('plan-toggle');
  if (!layout || !toggle) return;
  // 원래 자리에 표식을 남겨 같은 입력 요소를 이동한다. 저장·계산·이벤트 연결은 그대로 유지한다.
  const parts = Array.from(layout.querySelectorAll('[data-desktop],[data-mobile]'), node => {
    const origin = document.createComment(node.id);
    node.before(origin);
    return { node, origin };
  });
  function arrange(first) {
    const mobile = sheetNarrow.matches;
    for (const { node, origin } of parts) {
      const target = mobile ? node.dataset.mobile : node.dataset.desktop;
      if (target) document.getElementById(target).append(node);
      else origin.after(node);
    }
    const active = layout.querySelector('#right-tabs .active')?.dataset.tab;
    if (!first && typeof DesktopSpells !== 'undefined') {
      DesktopSpells.resetLayout();
      renderGrowthPlan();
      renderSpells();
    }
    if (!first) {
      document.getElementById('sheet-effects-dialog')?.close();
      if (typeof DesktopPets !== 'undefined') DesktopPets.reset();
    }
    switchTab(first && mobile ? 'growth' : active || 'weapons');
  }
  toggle.addEventListener('click', () => {
    const hidden = layout.classList.toggle('plan-hidden');
    toggle.setAttribute('aria-expanded', String(!hidden));
    toggle.title = hidden ? '빌드 열기' : '빌드 접기';
    toggle.setAttribute('aria-label', toggle.title);
  });
  sheetNarrow.addEventListener('change', () => arrange(false));
  arrange(true);
})();

function syncSheetCaption() {
  const caption = document.getElementById('sheet-caption');
  if (!caption) return;
  const name = document.getElementById('f-name').value.trim();
  const cls = state.selectedClass?.name;
  caption.textContent = [name, cls && (cls + ' ' + getLevel() + '레벨')].filter(Boolean).join(', ');
}

function showSheetEffects() {
  document.getElementById('sheet-effects-body').innerHTML = _coreTogglesHtml();
  document.getElementById('sheet-effects-dialog').showModal();
}

function syncSheetTools() {
  const host = document.getElementById('sheet-toggles');
  if (!host) return;
  const switches = _coreToggleList();
  const situations = _coreSituations();
  document.getElementById('sheet-effects-button').disabled = !(switches.length || situations.length);
  host.replaceChildren();
  function add(label, on, click) {
    const button = PFUI.button(label, click, 'chip-sel' + (on ? ' active' : ''));
    button.setAttribute('aria-pressed', String(on));
    if (on) button.prepend(PFUI.iconNode('check'));
    host.append(button);
  }
  if (document.getElementById('sheet-effects-dialog')?.open) document.getElementById('sheet-effects-body').innerHTML = _coreTogglesHtml();
  for (const t of switches) {
    if (!t.always && t.on) add(t.label, t.on, () => _onCoreToggle(t.option));
  }
  for (const sit of situations) if (sit.on) add(sit.label, sit.on, () => _onCoreSituation(sit.key));
}

// Fix recalcAll to also update mobile mirror attribute displays + auto-save
let _loadComplete = false;   // true = UI 초기화 + 클라우드 로드 모두 완료
let _uiReady = false;        // window.onload 완료
let _cloudResolved = false;  // 클라우드 로드 완료 (or 로그인 안 됨)
function _checkReady() {
  if (_uiReady && _cloudResolved && !_loadComplete) {
    _loadComplete = true;
    // 완전 빈 캐릭터면 기본 빌드(혈통/클래스/배경) 적용 — 아무것도 선택 안 된 상태 방지.
    if (typeof _maybeApplyDefaultBuild === 'function') _maybeApplyDefaultBuild();
    const done = () => _hideBootLoading('init');
    _ensureAllCatalogs().then(done, done);
  }
}
const _origRecalcAll = recalcAll;
recalcAll = function() {
  _origRecalcAll();
  syncSheetCaption();
  if (document.querySelector('#panel-pets.active')) renderPets();
  if (_isNarrowLayout() && document.querySelector('#panel-about.active')) DesktopSheet.pending();
  renderActiveConditions();
  // 정보 탭의 신격 칸, 방어 탭의 여벌 갑옷·방패
  if (typeof renderAboutDeity === 'function') renderAboutDeity();
  if (typeof renderSpareDefense === 'function') renderSpareDefense();
  // UI + 클라우드 모두 준비된 후에만 자동저장
  if (_loadComplete) save();
};

// Re-init window.onload to use new tab
window.onload = function() {
  buildSkills();
  buildConditions();
  initAllTemlButtons();
  initWeaponProfBadges();
  initArmorProfBadges();
  renderArmorCard();
  renderShieldCard();
  renderFeats();
  renderContainers();
  renderFormulas();
  renderLanguages();
  if (typeof renderRituals === 'function') renderRituals();
  renderPets();
  recalcAll();
  renderGrowthPlan();
  renderPortrait();
  // 전 카탈로그 로딩 게이트 선제 워밍 — catalogsReady를 미리 세워 loadData 복원이 지연 없이 진행되게(레거시 폴백 없음).
  if (typeof _ensureAllCatalogs === 'function') _ensureAllCatalogs();
  if (typeof _ensureEquipData === 'function') _ensureEquipData();  // FVTT 장비 카탈로그 사전 로드 (첫 브라우즈 즉시 표시)
  if (typeof _ensureAncData === 'function') _ensureAncData();      // FVTT 혈통/유산/배경 카탈로그 사전 로드 (P4, 캐릭터 생성 1단계)
  if (typeof PF2eSpell !== 'undefined') PF2eSpell.init().catch(()=>{});  // FVTT 주문 카탈로그 사전 로드 (P4)
  if (typeof PF2eDeity !== 'undefined') PF2eDeity.init().then(()=>{ if (typeof renderGrowthPlan==='function') renderGrowthPlan(); }).catch(()=>{});  // FVTT 신격 478 사전 로드 (P4 후속) — ready 후 핵심 빌드 슬롯 재렌더
  if (typeof PF2eFeat !== 'undefined') PF2eFeat.init().then(() => {        // FVTT 재주 카탈로그 + 교차참조 카테고리 (P4)
    // GrantItem(재주→재주/주문/효과/행동) getByUuid 해소용 — 자동화 전 인덱스 보장
    if (typeof PF2eData !== 'undefined') { PF2eData.loadCategory('effects').catch(()=>{}); PF2eData.loadCategory('actions').catch(()=>{}); }
    if (typeof PF2eAction !== 'undefined') PF2eAction.init().then(()=>{ if (typeof renderActions==='function') renderActions(); }).catch(()=>{});  // FVTT 행동 1340 단일소스 룩업 → 준비되면 행동 탭 재렌더(FVTT 표시데이터 반영, v0.44)
  }).catch(()=>{});
  _uiReady = true;
  _checkReady();
};
