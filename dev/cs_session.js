// ═════════════════════════════════════════════════
//  SESSION SYSTEM — 멀티플레이어 세션 (GM + 플레이어)
// ═══════════════════════════════════════════════

/* ── 세션 상태 ── */
let _sessionMode = false;
let _currentSession = null;   // {id, name, joinCode, gmUid, players}
let _isGM = false;
let _gmEditTarget = null;     // GM이 편집 중인 플레이어 uid (null이면 파티 뷰)

/* ── 맵 토큰 상태이상 동기화 (recalcAll → 변경 시에만 firestore write) ── */
let _lastTokenCondJson = '';
function syncTokenConditions() {
  if (typeof MapSync === 'undefined' || !MapSync.isActive || !MapSync.isActive()) return;
  if (MapSync.isGM && MapSync.isGM()) return;                 // GM은 자기 토큰 없음
  if (!MapSync.myToken || !MapSync.myToken()) return;         // 토큰 미배치면 skip
  const conds = (typeof state !== 'undefined' && state.conditions) ? state.conditions : {};
  const list = [];
  if (typeof CONDITIONS_DATA !== 'undefined') {
    CONDITIONS_DATA.forEach(c => {
      const v = parseInt(conds[c.name] || 0);
      const on = c.valued ? v > 0 : !!v;
      if (!on) return;
      let img = (typeof iconRelPath === 'function') ? iconRelPath('condition', c) : null;
      if (!img && c.id) img = 'systems/pf2e/icons/conditions/' + c.id + '.webp';  // 폴백
      list.push({ id: c.id || c.name, name: c.name, val: c.valued ? v : 0, img: img || '' });
    });
  }
  const json = JSON.stringify(list);
  if (json === _lastTokenCondJson) return;                   // 변경 없으면 write skip
  _lastTokenCondJson = json;
  if (MapSync.setMyConditions) MapSync.setMyConditions(list);
}

/* ── onSnapshot 리스너 해제 함수 ── */
let _sessionDocUnsub = null;
let _charDocUnsub = null;
let _partyUnsub = null;
let _rollsUnsub = null;
let _rollsReady = false; // 초기 스냅샷 스킵용
let _lastSavedData = null; // 자기 저장 데이터 — onSnapshot 자기 반응 스킵용
let _leavingSession = false; // 자진 퇴장 중 — onSnapshot 추방 감지 방지

/* ── 재시도/재연결 ── */
let _saveRetryTimer = null;
let _saveRetryCount = 0;
const _SAVE_RETRY_MAX = 5;
const _SAVE_RETRY_DELAYS = [2000, 4000, 8000, 15000, 30000]; // 지수 백오프

let _reconnectTimer = null;
const _RECONNECT_DELAY = 3000; // onSnapshot 에러 후 재연결 대기

/* ── 상수 ── */
const SESSION_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // I,O,0,1 제외
const SESSION_CODE_LEN = 6;

// ═══════════════════════════════════════════════
//  JOIN CODE 생성
// ═══════════════════════════════════════════════
function generateJoinCode() {
  let code = '';
  for (let i = 0; i < SESSION_CODE_LEN; i++) {
    code += SESSION_CODE_CHARS[Math.floor(Math.random() * SESSION_CODE_CHARS.length)];
  }
  return code;
}

// ═══════════════════════════════════════════════════
//  세션 생성 (GM)
// ═══════════════════════════════════════════════
async function createSession(name) {
  if (!currentUser) { alert('로그인이 필요합니다.'); return; }
  const code = generateJoinCode();
  // 충돌 검사
  const existing = await db.collection(PF_COL.sessions).where('joinCode', '==', code).get();
  if (!existing.empty) return createSession(name); // 재귀 재시도 (확률 극소)

  const docRef = await db.collection(PF_COL.sessions).add({
    gmUid: currentUser.uid,
    joinCode: code,
    name: name || '새 세션',
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    players: {}
  });
  _currentSession = {
    id: docRef.id,
    name: name || '새 세션',
    joinCode: code,
    gmUid: currentUser.uid,
    players: {}
  };
  _sessionMode = true;
  _isGM = true;
  _gmEditTarget = null;
  // localStorage 저장
  localStorage.setItem(PF_LS('pf2e_sessionId'), docRef.id);
  localStorage.setItem(PF_LS('pf2e_sessionRole'), 'gm');
  // UI 전환
  enterSessionUI();
  startSessionListeners();
  closeSessionModal();
}

// ═══════════════════════════════════════════════
//  세션 참가 (플레이어)
// ════════════════════════════════════════════════
async function joinSession(code) {
  if (!currentUser) { alert('로그인이 필요합니다.'); return; }
  code = code.toUpperCase().trim();
  if (code.length !== SESSION_CODE_LEN) { alert('참가 코드는 ' + SESSION_CODE_LEN + '자리입니다.'); return; }

  const snap = await db.collection(PF_COL.sessions).where('joinCode', '==', code).get();
  if (snap.empty) { alert('세션을 찾을 수 없습니다.'); return; }

  const doc = snap.docs[0];
  const data = doc.data();

  // 참가 코드로 들어오면 계정이 GM이어도 '플레이어'로 참가 (GM 모드는 GMSheet '시작하기'로만).
  // → 같은 계정으로도 플레이어 화면(안개 가림/메뉴 없음)을 그대로 테스트/플레이 가능.
  _currentSession = { id: doc.id, name: data.name, joinCode: data.joinCode, gmUid: data.gmUid, players: data.players || {} };
  _sessionMode = true;
  _isGM = false;
  _gmEditTarget = null;
  localStorage.setItem(PF_LS('pf2e_sessionId'), doc.id);
  localStorage.setItem(PF_LS('pf2e_sessionRole'), 'player');

  closeSessionModal();
  // 슬롯 선택 모달 — 선택 완료 시 세션 참가 처리
  openCharacterChoiceModal();
}

// ═════════════════════════════════════════════════
//  세션 복귀 (새로고침/재접속)
// ══════════════════════════════════════════════════
async function restoreSession() {
  const sid = localStorage.getItem(PF_LS('pf2e_sessionId'));
  if (!sid || !currentUser) return false;

  try {
    const doc = await db.collection(PF_COL.sessions).doc(sid).get();
    if (!doc.exists) {
      clearSessionStorage();
      return false;
    }
    const data = doc.data();
    // GM이거나 플레이어 목록에 있는지 확인
    const isGM = data.gmUid === currentUser.uid;
    const isPlayer = data.players && data.players[currentUser.uid];
    if (!isGM && !isPlayer) {
      clearSessionStorage();
      return false;
    }
    _currentSession = { id: doc.id, name: data.name, joinCode: data.joinCode, gmUid: data.gmUid, players: data.players || {} };
    _sessionMode = true;
    // 역할은 '계정==gmUid'가 아니라 입장 시 저장된 역할로 결정 (같은 계정이 플레이어로 참가 가능)
    _isGM = localStorage.getItem(PF_LS('pf2e_sessionRole')) === 'gm';
    _gmEditTarget = null;
    enterSessionUI();
    startSessionListeners();
    // 플레이어: 세션 슬롯으로 전환 후 로드
    if (!_isGM) {
      const myInfo = data.players[currentUser.uid];
      if (myInfo && myInfo.slotId) {
        currentSlot = myInfo.slotId;
        localStorage.setItem(PF_LS('pf2e_lastSlot'), currentSlot);
      }
      loadSessionCharacter(currentUser.uid);
    }
    return true;
  } catch (e) {
    console.error('[restoreSession]', e);
    clearSessionStorage();
    return false;
  }
}

function clearSessionStorage() {
  localStorage.removeItem(PF_LS('pf2e_sessionId'));
  localStorage.removeItem(PF_LS('pf2e_sessionRole'));
}

// ══════════════════════════════════════════════════
//  세션 나가기
// ════════════════════════════════════════════════
async function leaveSession() {
  if (!_currentSession) return;
  if (_isGM) {
    if (!confirm('세션을 삭제하시겠습니까?')) return;
    try {
      // rolls 서브컬렉션 삭제
      const rollSnap = await db.collection(PF_COL.sessions).doc(_currentSession.id).collection('rolls').get();
      const batch = db.batch();
      rollSnap.forEach(d => batch.delete(d.ref));
      batch.delete(db.collection(PF_COL.sessions).doc(_currentSession.id));
      await batch.commit();
      // 플레이어 캐릭터의 sessionId는 각 클라이언트의 onSnapshot에서 자동 정리됨
    } catch (e) {
      console.error('[deleteSession]', e);
    }
  } else {
    if (!confirm('세션을 나가시겠습니까?\n캐릭터는 개인 슬롯에 그대로 유지됩니다.')) return;
    _leavingSession = true; // 자진 퇴장 — onSnapshot 추방 감지 방지
    try {
      // 캐릭터 doc에서 sessionId 제거
      const mySlot = _currentSession.players[currentUser.uid]?.slotId;
      if (mySlot) {
        await db.collection('users').doc(currentUser.uid)
          .collection(PF_COL.characters).doc(mySlot).update({
            sessionId: firebase.firestore.FieldValue.delete()
          });
      }
      // players map에서 제거
      const playerField = 'players.' + currentUser.uid;
      await db.collection(PF_COL.sessions).doc(_currentSession.id).update({
        [playerField]: firebase.firestore.FieldValue.delete()
      });
    } catch (e) {
      console.error('[leaveSession]', e);
    }
  }
  stopSessionListeners();
  _sessionMode = false;
  _currentSession = null;
  _isGM = false;
  _gmEditTarget = null;
  clearSessionStorage();
  exitSessionUI();
}

// ═════════════════════════════════════════════════
//  세션 캐릭터 저장/로드
// ══════════════════════════════════════════════════
function sessionSaveNow() {
  if (!_currentSession || !currentUser) return;
  // GM이 파티 뷰(편집 대상 없음)이면 저장 불필요
  if (_isGM && !_gmEditTarget) return;

  const st = document.getElementById('save-status');
  const data = collectData();

  let targetUid, targetSlot;
  if (_isGM && _gmEditTarget) {
    // GM이 플레이어 캐릭터 편집 → 해당 플레이어의 개인 슬롯에 저장
    targetUid = _gmEditTarget;
    targetSlot = _currentSession.players[_gmEditTarget]?.slotId;
  } else {
    // 플레이어 세션 모드 → 자기 슬롯에 저장
    targetUid = currentUser.uid;
    targetSlot = currentSlot;
  }
  if (!targetSlot) return;

  var jsonData = JSON.stringify(data);
  // 변경 없음 — write 스킵 (직전 저장과 동일하면 firestore 호출 안 함)
  var prevJson = (targetUid === currentUser.uid) ? _lastSavedData : (_isGM ? _gmLastSavedData : null);
  if (jsonData === prevJson) {
    if (st) { st.textContent = '저장완료'; st.style.color = 'var(--green)'; }
    return;
  }
  if (st) { st.textContent = '저장 중...'; st.style.color = 'var(--accent)'; }
  // 자기-반응 스킵용은 write 전 설정(3초 디바운스 자기-되돌림 레이스 방지). 스킵돼도 무해:
  // 내 jsonData와 일치하는 스냅샷은 실제로 안 오고, 타 기기 스냅샷(다른 데이터)은 정상 적용됨.
  if (targetUid === currentUser.uid) _lastSavedData = jsonData;
  else if (_isGM) _gmLastSavedData = jsonData;
  const _saveRef = db.collection('users').doc(targetUid).collection(PF_COL.characters).doc(targetSlot);
  safeSaveCharacter(_saveRef, {
      data: jsonData,
      name: data.name || '이름 없음',
      sessionId: _currentSession.id,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }).then((res) => {
      if (res.skipped === 'stale') { if (st) { st.textContent = '다른 곳 변경 감지 — 동기화 중'; st.style.color = 'var(--accent)'; } return; }
      if (res.skipped === 'destructive') { console.warn('[sessionSave] 파괴적 저장 차단 — 빈/축소 데이터로 덮어쓰기 거부', res); if (st) { st.textContent = '데이터 손실 방지 — 저장 보류'; st.style.color = 'var(--red-light)'; } return; }
      _lastWrittenJson = jsonData;   // _lastSavedData/_gmLastSavedData 는 write 전 설정됨
      if (st) { st.textContent = '저장완료'; st.style.color = 'var(--green)'; }
      _saveRetryCount = 0;
      if (_saveRetryTimer) { clearTimeout(_saveRetryTimer); _saveRetryTimer = null; }
    }).catch((e) => {
      console.error('[sessionSave]', e);
      _saveRetryCount++;
      if (_saveRetryCount <= _SAVE_RETRY_MAX) {
        var delay = _SAVE_RETRY_DELAYS[Math.min(_saveRetryCount - 1, _SAVE_RETRY_DELAYS.length - 1)];
        if (st) { st.textContent = '저장 실패 — ' + Math.round(delay/1000) + '초 후 재시도 (' + _saveRetryCount + '/' + _SAVE_RETRY_MAX + ')'; st.style.color = 'var(--red-light)'; }
        if (_saveRetryTimer) clearTimeout(_saveRetryTimer);
        _saveRetryTimer = setTimeout(function() { _saveRetryTimer = null; sessionSaveNow(); }, delay);
      } else {
        if (st) { st.textContent = '저장 실패 — 네트워크를 확인하세요'; st.style.color = 'var(--red-light)'; }
        _saveRetryCount = 0;
      }
    });
}

// 시트 로딩 오버레이 — 전체화면 부트 오버레이(구르는 d20 + 문구) 재사용.
// GM 시트 전환/세션 캐릭터 로드 중 빈 시트가 보이던 것을 화면 덮어 가림(사용자 지정). 무한대기 안전망 포함.
var _sheetLoadTimer = null;
function _sheetLoadingShow() {
  if (typeof _showBootLoading === 'function') _showBootLoading();
  if (_sheetLoadTimer) clearTimeout(_sheetLoadTimer);
  _sheetLoadTimer = setTimeout(_sheetLoadingHide, 20000);   // 네트워크 지연 무한대기 방지
}
function _sheetLoadingHide() {
  if (_sheetLoadTimer) { clearTimeout(_sheetLoadTimer); _sheetLoadTimer = null; }
  if (typeof _hideBootLoading === 'function') _hideBootLoading();
}

// GM 시트 전환/세션 로드 전, 이전 플레이어 데이터 잔상 제거.
// ⚠ loadData는 존재하는 필드만 덮어써서(if(d.X)), 리셋 없이 전환하면 새 캐릭터에 없는 필드가 이전 값으로 남는다.
//   특히 빈/미완성 슬롯으로 전환하면 loadData조차 안 불려 이전 시트가 통째로 남음("뭘 눌러도 똑같이 보이는" 버그).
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

  // ── DOM 입력/버튼 리셋(loadData가 '존재 시에만' 세팅하는 값들) ──
  var g = function(id){ return document.getElementById(id); };
  var setv = function(id, v){ var el = g(id); if (el) el.value = v; };
  ['f-name','name','f-xp','xp','f-age','f-gender','f-notes','notes','combat-notes','equip-notes','hp-cur','hp-max','hp-temp','shield-hp-cur'].forEach(function(id){ setv(id, ''); });
  setv('f-level','1'); setv('level','1'); setv('speed','25');
  setv('dying','0'); setv('wounded','0'); setv('fp-cur','0'); setv('fp-max','0');
  setv('hero-points','1'); if (typeof loadHeroPoints === 'function') { try { loadHeroPoints(1); } catch(e){} }
  ['ac','fort','ref','will','perc','classdc','spatk'].forEach(function(p){ setv('prof-'+p, '0'); });
  ['simple','martial','advanced','unarmed'].forEach(function(c){ setv('prof-weapon-'+c, '0'); });
  if (typeof SKILLS !== 'undefined') SKILLS.forEach(function(sk){ setv('sk-prof-'+sk.id, '0'); setv('lore-name-'+sk.id, ''); });
  ['name','ac','dex'].forEach(function(k){ setv('armor-'+k, k==='name' ? '' : '0'); });
  ['name','ac','hard','hp'].forEach(function(k){ setv('shield-'+k, k==='name' ? '' : '0'); });
  for (var r=1; r<=10; r++) { setv('slots-max-'+r, '0'); }
  ['gp','sp','cp','pp'].forEach(function(c){ setv('cur-'+c, ''); });
  [['btn-class','클래스 선택...'],['btn-subclass','서브클래스...'],['btn-ancestry','혈통 선택...'],['btn-background','배경 선택...'],['btn-heritage','유산...']].forEach(function(p){ var b = g(p[0]); if (b) { b.textContent = p[1]; b.classList.remove('filled'); } });
  var subBtn = g('btn-subclass'); if (subBtn) subBtn.style.display = 'none';
}

function loadSessionCharacter(uid) {
  const st = document.getElementById('save-status');
  if (st) { st.textContent = '불러오는 중...'; st.style.color = 'var(--accent)'; }
  _sheetLoadingShow();   // 화면 덮는 로딩 연출 — 로드 완료(성공/빈/실패) 시 해제
  _loadComplete = false;
  _resetSheetForSwitch();   // 이전 플레이어 잔상 제거(핵심 — 데이터 누수/빈 슬롯 시 이전 시트 잔존 방지)
  // 세션 players map에서 해당 플레이어의 슬롯 확인
  const slotId = _currentSession.players[uid]?.slotId;
  if (!slotId) {
    if (st) { st.textContent = '슬롯 미지정'; st.style.color = 'var(--text2)'; }
    _rebuildAllUI(); recalcAll();   // 빈 시트로 반영
    _cloudResolved = true; _checkReady();
    _sheetLoadingHide();
    return;
  }
  db.collection('users').doc(uid)
    .collection(PF_COL.characters).doc(slotId).get().then(doc => {
      if (doc.exists && doc.data().data) {
        const data = JSON.parse(doc.data().data);
        if (typeof resetCloudVersion === 'function') resetCloudVersion(doc);   // 동시편집 보호: 기준 버전 기록
        _loadComplete = false;
        loadData(data);
        _rebuildAllUI();
        _cloudResolved = true; _checkReady();
        recalcAll();
        if (st) { st.textContent = '불러오기 완료'; st.style.color = 'var(--green)'; }
      } else {
        if (st) { st.textContent = '빈 캐릭터'; st.style.color = 'var(--text2)'; }
        _rebuildAllUI(); recalcAll();   // 빈 시트로 반영(이전 플레이어 잔존 방지)
        _cloudResolved = true; _checkReady();
      }
    }).catch(e => {
      console.error('[loadSessionChar]', e);
      if (st) { st.textContent = '로드 실패'; st.style.color = 'var(--red-light)'; }
      _cloudResolved = true; _checkReady();
    }).then(_sheetLoadingHide, _sheetLoadingHide);   // finally: 어떤 경우에도 오버레이 해제
}

// 모든 UI 재구축 (loadFromCloud와 동일 패턴)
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

// 개인 슬롯을 세션에 연결 (캐릭터 복사 없이 슬롯 직접 사용)
async function selectSlotForSession(slotId) {
  if (!_currentSession || !currentUser) return;
  try {
    // 기존에 다른 슬롯으로 참가 중이었다면 그 슬롯의 sessionId 정리
    const prevSlot = _currentSession.players[currentUser.uid]?.slotId;
    if (prevSlot && prevSlot !== slotId) {
      await db.collection('users').doc(currentUser.uid)
        .collection(PF_COL.characters).doc(prevSlot).update({
          sessionId: firebase.firestore.FieldValue.delete()
        }).catch(function() {});
    }
    // 세션 players map에 slotId 등록
    const playerField = 'players.' + currentUser.uid;
    await db.collection(PF_COL.sessions).doc(_currentSession.id).update({
      [playerField + '.displayName']: currentUser.displayName || currentUser.email || '???',
      [playerField + '.joinedAt']: firebase.firestore.FieldValue.serverTimestamp(),
      [playerField + '.slotId']: slotId
    });
    // 캐릭터 doc에 sessionId 기록
    await db.collection('users').doc(currentUser.uid)
      .collection(PF_COL.characters).doc(slotId).set({
        sessionId: _currentSession.id
      }, { merge: true });
    // 로컬 상태 설정
    _currentSession.players[currentUser.uid] = {
      displayName: currentUser.displayName || '???',
      slotId: slotId
    };
    currentSlot = slotId;
    localStorage.setItem(PF_LS('pf2e_lastSlot'), slotId);
    // 세션 UI 활성화
    enterSessionUI();
    startSessionListeners();
    // 캐릭터 로드
    loadSessionCharacter(currentUser.uid);
    closeSessionModal();
  } catch (e) {
    console.error('[selectSlotForSession]', e);
    alert('세션 참가 실패: ' + e.message);
  }
}



// ═════════════════════════════════════════════════
//  onSnapshot 리스너
// ═════════════════════════════════════════════════
function startSessionListeners() {
  if (!_currentSession) return;

  // 기존 리스너 해제 (재연결 시 중복 방지)
  if (_sessionDocUnsub) { _sessionDocUnsub(); _sessionDocUnsub = null; }
  if (_charDocUnsub) { _charDocUnsub(); _charDocUnsub = null; }
  if (_rollsUnsub) { _rollsUnsub(); _rollsUnsub = null; }

  // ── 주사위 공유 콜백 설정 ──
  if (typeof DiceRoller !== 'undefined' && DiceRoller.onRoll) {
    DiceRoller.onRoll(function(entry) {
      if (!_sessionMode || !_currentSession || !currentUser) return;
      var charName = (typeof state !== 'undefined' && state.name) || currentUser.displayName || '???';
      db.collection(PF_COL.sessions).doc(_currentSession.id).collection('rolls').add({
        uid: currentUser.uid,
        characterName: charName,
        label: entry.label,
        dice: entry.dice,
        modifier: entry.modifier || 0,
        total: entry.total,
        isNat20: !!entry.isNat20,
        isNat1: !!entry.isNat1,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }).catch(function(e) { console.warn('[sessionRoll]', e); });
    });
  }

  // 세션 문서 실시간 감시 (players 변경 등)
  _sessionDocUnsub = db.collection(PF_COL.sessions).doc(_currentSession.id)
    .onSnapshot(doc => {
      if (!doc.exists) {
        // 세션이 삭제됨 (GM이 삭제)
        if (!_isGM) {
          // 캐릭터 doc에서 sessionId 정리
          const mySlot = currentSlot;
          if (mySlot && currentUser) {
            db.collection('users').doc(currentUser.uid)
              .collection(PF_COL.characters).doc(mySlot).update({
                sessionId: firebase.firestore.FieldValue.delete()
              }).catch(function() {});
          }
          alert('세션이 종료되었습니다.');
          stopSessionListeners();
          _sessionMode = false;
          _currentSession = null;
          _isGM = false;
          clearSessionStorage();
          exitSessionUI();
        }
        return;
      }
      const data = doc.data();
      _currentSession.players = data.players || {};
      _currentSession.name = data.name;
      // 플레이어: 자신이 players map에서 제거됨 (추방)
      if (!_isGM && currentUser && !data.players[currentUser.uid]) {
        if (_leavingSession) return; // 자진 퇴장 중이면 무시
        alert('세션에서 퇴장되었습니다.');
        stopSessionListeners();
        _sessionMode = false;
        _currentSession = null;
        _isGM = false;
        clearSessionStorage();
        exitSessionUI();
        return;
      }
      updateSessionBar();
      if (_isGM && typeof renderGMDashboard === 'function') renderGMDashboard();
    }, function(err) {
      console.error('[sessionDocListener]', err);
      // 리스너 끊김 → 재연결 시도
      if (_sessionMode && _currentSession) {
        setTimeout(function() { if (_sessionMode) startSessionListeners(); }, _RECONNECT_DELAY);
      }
    });

  // 플레이어: 자기 캐릭터 문서 감시 (GM 편집 반영)
  if (!_isGM) {
    const mySlot = _currentSession.players[currentUser.uid]?.slotId || currentSlot;
    _charDocUnsub = db.collection('users').doc(currentUser.uid)
      .collection(PF_COL.characters).doc(mySlot)
      .onSnapshot(doc => {
        if (!doc.exists || !doc.data().data) return;
        if (typeof noteCloudVersion === 'function') noteCloudVersion(doc);   // 동시편집 보호: 최신 버전 추적
        const remoteData = doc.data().data;
        // 자기가 방금 저장한 데이터면 스킵 (무한 루프 방지)
        if (remoteData === _lastSavedData) return;
        const localData = JSON.stringify(collectData());
        if (remoteData !== localData) {
          const prev = _loadComplete;
          _loadComplete = false;
          loadData(JSON.parse(remoteData));
          _rebuildAllUI();
          _preserveAndRecalc();
          _loadComplete = prev;
          // GM 편집 수신 후 플레이어 측에서도 저장 (정본 유지)
          save();
        }
      }, function(err) {
        console.error('[charDocListener]', err);
        // 리스너 끊김 → 재연결 시도
        if (_sessionMode && _currentSession) {
          setTimeout(function() { if (_sessionMode) startSessionListeners(); }, _RECONNECT_DELAY);
        }
      });
  }

  // ── 주사위 공유 리스너 ──
  _rollsReady = false;
  _rollsUnsub = db.collection(PF_COL.sessions).doc(_currentSession.id)
    .collection('rolls')
    .limit(100)
    .onSnapshot(function(snap) {
      if (!_rollsReady) { _rollsReady = true; return; }
      snap.docChanges().forEach(function(change) {
        if (change.type === 'added') {
          var data = change.doc.data();
          if (data.uid !== currentUser.uid && typeof DiceRoller !== 'undefined') {
            DiceRoller.showRemoteToast(data);
          }
        }
      });
    });

  // ── 맵/토큰 실시간 동기화 (Phase A~) ──
  // _isGM 반영: GM이 세션 생성/복원으로 이 경로를 타도 맵 GM 권한 유지 (배경/안개 업로드)
  if (typeof MapSync !== 'undefined') {
    MapSync.start(_currentSession.id, { isGM: _isGM, uid: currentUser.uid });
  }
}

function stopSessionListeners() {
  if (_sessionDocUnsub) { _sessionDocUnsub(); _sessionDocUnsub = null; }
  if (_charDocUnsub) { _charDocUnsub(); _charDocUnsub = null; }
  if (_partyUnsub) { _partyUnsub(); _partyUnsub = null; }
  if (_rollsUnsub) { _rollsUnsub(); _rollsUnsub = null; }
  _rollsReady = false;
  _leavingSession = false;
  _lastSavedData = null;
  _gmLastSavedData = null;
  // 재시도/재연결 타이머 정리
  if (_saveRetryTimer) { clearTimeout(_saveRetryTimer); _saveRetryTimer = null; }
  _saveRetryCount = 0;
  if (_reconnectTimer) { clearTimeout(_reconnectTimer); _reconnectTimer = null; }
  // 주사위 콜백 해제
  if (typeof DiceRoller !== 'undefined' && DiceRoller.onRoll) {
    DiceRoller.onRoll(null);
  }
  // 맵/토큰 동기화 해제
  if (typeof MapSync !== 'undefined') MapSync.stop();
}

// ═══════════════════════════════════════════════
//  UI: 세션 모드 전환
// ════════════════════════════════════════════════
function enterSessionUI() {
  document.body.classList.add('in-session');   // 지도 탭 노출 (세션 전용)
  if (_isGM) {
    if (typeof renderGMDashboard === 'function') renderGMDashboard();
  } else {
    // 플레이어: 세션 바 표시 + 슬롯 바 숨김
    const slotBar = document.getElementById('slot-bar');
    if (slotBar) slotBar.style.display = 'none';
    let bar = document.getElementById('session-bar');
    if (bar) bar.style.display = 'flex';
    updateSessionBar();
    // auth-area에서 "세션 참가" → "세션 나가기"로 변경
    const area = document.getElementById('auth-area');
    if (area) {
      area.innerHTML = '<span class="auth-user">' + (currentUser.displayName || currentUser.email) + '</span>' +
        /* 저장 버튼은 톱니 메뉴로 이동 */ '' +
        '<button class="btn btn-danger" onclick="leaveSession()">세션 나가기</button>' +
        '<button class="btn btn-ghost" onclick="googleLogout()">로그아웃</button>';
    }
  }
}

function exitSessionUI() {
  const bar = document.getElementById('session-bar');
  if (bar) bar.style.display = 'none';
  document.body.classList.remove('in-session');   // 지도 토글 버튼 숨김
  // 헤더 로고를 기본값으로 복원 (세션 미소속)
  var _b = document.getElementById('hdr-brand');
  if (_b) _b.textContent = (typeof _defaultBrand !== 'undefined' && _defaultBrand) ? _defaultBrand : 'Pathforge';
  // 전체화면 지도를 보던 중 세션 종료 시 닫기
  if (typeof MapView !== 'undefined' && MapView.closeFullscreen) MapView.closeFullscreen();
  // 일반 플레이어 모드로 복귀
  if (currentUser) {
    const slotBar = document.getElementById('slot-bar');
    if (slotBar) slotBar.style.display = 'flex';
    updateSlotBar();
    loadSlotNames(currentUser.uid);
    loadFromCloud();
    // auth-area 복원
    const area = document.getElementById('auth-area');
    if (area) {
      area.innerHTML = '<span class="auth-user">' + (currentUser.displayName || currentUser.email) + '</span>' +
        '<button class="btn btn-ghost" onclick="loadFromCloud()">불러오기</button>' +
        /* 저장 버튼은 톱니 메뉴로 이동 */ '' +
        '<button class="btn btn-green" onclick="if(typeof openJoinSessionModal===\'function\')openJoinSessionModal()">세션 참가</button>' +
        '<button class="btn btn-ghost" onclick="googleLogout()">로그아웃</button>';
    }
  }
}

function updateSessionBar() {
  if (typeof _updateHeaderBrand === 'function') _updateHeaderBrand();
  const bar = document.getElementById('session-bar');
  if (!bar || !_currentSession) return;
  const playerCount = Object.keys(_currentSession.players || {}).length;
  const roleLabel = _isGM ? '<span style="color:#f5c518;font-weight:700;">GM</span>' : '<span style="color:#3498db;">플레이어</span>';
  // GM: 참가 코드 표시, 플레이어: 세션 이름만 표시
  var midInfo = _isGM
    ? '<span style="color:#888;font-size:11px;">참가 코드: <strong style="color:#fff;font-family:monospace;letter-spacing:2px;">' + _currentSession.joinCode + '</strong>' +
        '<button onclick="navigator.clipboard.writeText(\'' + _currentSession.joinCode + '\').then(()=>this.textContent=\'복사됨\').catch(()=>{})" style="background:none;border:none;color:#f5c518;cursor:pointer;font-size:11px;margin-left:4px;" title="코드 복사">복사</button></span>'
    : '';
  bar.innerHTML =
    '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;width:100%;">' +
      '<span style="color:#f5c518;font-weight:700;"><pf-icon name=die></pf-icon> ' + (_currentSession.name || '세션') + '</span>' +
      roleLabel +
      midInfo +
      '<span style="color:#888;font-size:11px;">참가자 ' + playerCount + '명</span>' +
      '<button class="btn btn-danger" onclick="leaveSession()" style="margin-left:auto;">' + (_isGM ? '세션 삭제' : '세션 나가기') + '</button>' +
    '</div>';
}

function updateSessionButtons() {
  // (no-op — 버튼은 모드 선택으로 이동됨)
}

// ══════════════════════════════════════════════════
//  UI: 세션 모달
// ════════════════════════════════════════════════
function openCreateSessionModal() {
  if (!currentUser) { alert('로그인이 필요합니다.'); return; }
  const overlay = _getOrCreateSessionOverlay();
  overlay.innerHTML =
    '<div class="session-modal">' +
      '<h3 style="color:#f5c518;margin:0 0 16px;">새 세션 만들기</h3>' +
      '<input id="session-name-input" type="text" placeholder="세션 이름 (예: 멸망의 시대)" maxlength="30" style="width:100%;padding:8px;background:#222;border:1px solid #555;color:#fff;border-radius:4px;font-size:14px;box-sizing:border-box;">' +
      '<div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end;">' +
        '<button class="btn btn-ghost" onclick="closeSessionModal()">취소</button>' +
        '<button class="btn btn-confirm" onclick="createSession(document.getElementById(\'session-name-input\').value)">만들기</button>' +
      '</div>' +
    '</div>';
  overlay.classList.remove('hidden');
  setTimeout(() => document.getElementById('session-name-input')?.focus(), 100);
}

function openJoinSessionModal() {
  if (!currentUser) { alert('로그인이 필요합니다.'); return; }
  const overlay = _getOrCreateSessionOverlay();
  overlay.innerHTML =
    '<div class="session-modal">' +
      '<h3 style="color:#3498db;margin:0 0 16px;">세션 참가</h3>' +
      '<input id="session-code-input" type="text" placeholder="참가 코드 (6자리)" maxlength="6" style="width:100%;padding:8px;background:#222;border:1px solid #555;color:#fff;border-radius:4px;font-size:18px;text-align:center;letter-spacing:4px;font-family:monospace;box-sizing:border-box;text-transform:uppercase;">' +
      '<div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end;">' +
        '<button class="btn btn-ghost" onclick="closeSessionModal()">취소</button>' +
        '<button class="btn btn-green" onclick="joinSession(document.getElementById(\'session-code-input\').value)">참가</button>' +
      '</div>' +
    '</div>';
  overlay.classList.remove('hidden');
  setTimeout(() => document.getElementById('session-code-input')?.focus(), 100);
}

function openCharacterChoiceModal() {
  if (!currentUser || !_currentSession) return;
  const overlay = _getOrCreateSessionOverlay();
  let html =
    '<div class="session-modal" style="max-width:400px;">' +
      '<h3 style="color:#f5c518;margin:0 0 16px;">세션에 참가할 캐릭터 선택</h3>' +
      '<p style="color:#aaa;font-size:12px;margin:0 0 12px;">개인 슬롯의 캐릭터를 그대로 세션에서 사용합니다.</p>' +
      '<div id="session-slot-list" style="display:flex;flex-direction:column;gap:4px;">로딩 중...</div>' +
      '<div style="border-top:1px solid #444;margin:12px 0 8px;"></div>' +
      '<button class="btn btn-ghost" onclick="closeSessionModal();_sessionMode=false;_currentSession=null;clearSessionStorage();" style="width:100%;justify-content:center;">취소</button>' +
    '</div>';
  overlay.innerHTML = html;
  overlay.classList.remove('hidden');
  // 개인 슬롯 목록 로드
  db.collection('users').doc(currentUser.uid).collection(PF_COL.characters).get().then(snap => {
    const list = document.getElementById('session-slot-list');
    if (!list) return;
    let items = '';
    for (let i = 1; i <= 5; i++) {
      const slotId = 'slot' + i;
      const doc = snap.docs.find(d => d.id === slotId);
      const d = doc ? doc.data() : null;
      const name = (d && d.name && d.name !== '이름 없음') ? d.name : null;
      const inSession = d && d.sessionId;
      if (inSession) {
        items += '<button disabled style="padding:8px;background:#222;color:#666;border:1px solid #333;border-radius:4px;text-align:left;font-size:12px;cursor:not-allowed;">' +
          '슬롯 ' + i + ': ' + (name || '빈 슬롯') + ' <span style="color:#e74c3c;font-size:10px;">— 다른 세션 참가 중</span></button>';
      } else {
        const label = name ? '<strong style="color:#fff;">' + name + '</strong>' : '<span style="color:#888;">빈 슬롯 (새 캐릭터)</span>';
        items += '<button onclick="selectSlotForSession(\'' + slotId + '\')" style="padding:8px;background:#333;color:#ccc;border:1px solid #555;border-radius:4px;cursor:pointer;text-align:left;font-size:12px;">슬롯 ' + i + ': ' + label + '</button>';
      }
    }
    list.innerHTML = items;
  });
}

function _getOrCreateSessionOverlay() {
  let overlay = document.getElementById('session-modal-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'session-modal-overlay';
    overlay.className = 'session-overlay hidden';
    overlay.addEventListener('click', function(e) { if (e.target === overlay) closeSessionModal(); });
    document.body.appendChild(overlay);
  }
  return overlay;
}

function closeSessionModal() {
  const overlay = document.getElementById('session-modal-overlay');
  if (overlay) overlay.classList.add('hidden');
}

// ═══════════════════════════════════════════════
//  GM 모드: 세션 만들기/참가 선택 모달
// ═══════════════════════════════════════════════
function openGMSessionChoiceModal() {
  const overlay = _getOrCreateSessionOverlay();
  overlay.innerHTML =
    '<div class="session-modal" style="max-width:360px;text-align:center;">' +
      '<h3 style="color:#f5c518;margin:0 0 20px;"><pf-icon name=scroll></pf-icon> 게임마스터 모드</h3>' +
      '<button onclick="openCreateSessionModal()" style="width:100%;padding:12px;background:#f5c518;color:#000;border:none;border-radius:6px;cursor:pointer;font-size:15px;font-weight:700;margin-bottom:16px;">새 세션 만들기</button>' +
      '<div style="border-top:1px solid #444;padding-top:12px;">' +
        '<button onclick="closeSessionModal();localStorage.removeItem(\'pf2e_appMode\');showModeSelection();" style="background:none;border:none;color:#888;cursor:pointer;font-size:12px;">← 뒤로가기</button>' +
      '</div>' +
    '</div>';
  overlay.classList.remove('hidden');
}

// ═══════════════════════════════════════════════════
//  autoSaveNow 오버라이드
// ════════════════════════════════════════════════
const _origAutoSaveNow = autoSaveNow;
autoSaveNow = function() {
  // GM이 플레이어 편집 중이면 세션 저장 경로
  if (_sessionMode && _isGM && _gmEditTarget) return sessionSaveNow();
  // 플레이어 세션 모드: 자기 슬롯에 sessionId 포함 저장
  if (_sessionMode && !_isGM) return sessionSaveNow();
  // 일반 모드
  return _origAutoSaveNow();
};

// ═══════════════════════════════════════════════
//  GM 세션 모드 (?gmsession=ID 파라미터)
// ═══════════════════════════════════════════════
let _gmPlayerTabs = [];       // [{uid, displayName}]
let _gmActiveTab = null;      // 현재 보고 있는 플레이어 uid

function checkGMSessionParam() {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get('gmsession');
  if (!sessionId) return false;
  // auth 완료 후 호출되므로 currentUser가 있어야 함
  if (!currentUser) return false;
  _pendingGMSession = sessionId;
  return true;
}

let _pendingGMSession = null;

async function enterGMSessionMode(sessionId) {
  // GM 진입 시작부터 전체화면 로딩으로 화면을 덮는다 — 세션 조회+첫 플레이어 로드 전까지 빈/1레벨 시트가
  //   노출되던 문제 방지(loadSessionCharacter도 다시 show하지만 그 이전 async 구간이 안 덮였음). 각 종료 경로에서 hide.
  _sheetLoadingShow();
  try {
    const doc = await db.collection(PF_COL.sessions).doc(sessionId).get();
    if (!doc.exists) { alert('세션을 찾을 수 없습니다.'); _sheetLoadingHide(); return; }
    const data = doc.data();
    if (data.gmUid !== currentUser.uid) { alert('이 세션의 GM이 아닙니다.'); _sheetLoadingHide(); return; }

    _currentSession = { id: doc.id, name: data.name, joinCode: data.joinCode, gmUid: data.gmUid, players: data.players || {} };
    _sessionMode = true;
    _isGM = true;
    document.body.classList.add('in-session');   // 지도 탭 노출 (GM)

    // 이전 세션의 누적 rolls 정리 (read 비용 절감)
    try {
      const oldRolls = await db.collection(PF_COL.sessions).doc(sessionId).collection('rolls').get();
      if (!oldRolls.empty) {
        const batch = db.batch();
        oldRolls.forEach(d => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (e) { console.warn('[rolls cleanup]', e); }

    // 슬롯 바 숨기기
    const slotBar = document.getElementById('slot-bar');
    if (slotBar) slotBar.style.display = 'none';

    // 플레이어 탭 바 생성
    _buildPlayerTabBar();

    // 세션 문서 실시간 감시 (플레이어 참가/퇴장 → 탭 갱신)
    _sessionDocUnsub = db.collection(PF_COL.sessions).doc(sessionId)
      .onSnapshot(snap => {
        if (!snap.exists) return;
        const d = snap.data();
        _currentSession.players = d.players || {};
        _buildPlayerTabBar();
      }, function(err) {
        console.error('[GM sessionDocListener]', err);
        // 리스너 끊김 → 재연결
        if (_sessionMode && _currentSession) {
          setTimeout(function() {
            if (!_sessionMode || !_currentSession) return;
            _sessionDocUnsub = db.collection(PF_COL.sessions).doc(_currentSession.id)
              .onSnapshot(snap => {
                if (!snap.exists) return;
                const d2 = snap.data();
                _currentSession.players = d2.players || {};
                _buildPlayerTabBar();
              }, function(e2) { console.error('[GM sessionDoc reconnect]', e2); });
          }, _RECONNECT_DELAY);
        }
      });

    // 주사위 공유 콜백 + 리스너 (GM도 주사위 공유 수신)
    if (typeof DiceRoller !== 'undefined' && DiceRoller.onRoll) {
      DiceRoller.onRoll(function(entry) {
        if (!_sessionMode || !_currentSession || !currentUser) return;
        var charName = 'GM';
        db.collection(PF_COL.sessions).doc(_currentSession.id).collection('rolls').add({
          uid: currentUser.uid, characterName: charName,
          label: entry.label, dice: entry.dice, modifier: entry.modifier || 0,
          total: entry.total, isNat20: !!entry.isNat20, isNat1: !!entry.isNat1,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        }).catch(function(e) { console.warn('[gmSessionRoll]', e); });
      });
    }
    _rollsReady = false;
    _rollsUnsub = db.collection(PF_COL.sessions).doc(sessionId)
      .collection('rolls')
      .limit(100)
      .onSnapshot(function(snap) {
        if (!_rollsReady) { _rollsReady = true; return; }
        snap.docChanges().forEach(function(change) {
          if (change.type === 'added') {
            var d2 = change.doc.data();
            if (d2.uid !== currentUser.uid && typeof DiceRoller !== 'undefined') {
              DiceRoller.showRemoteToast(d2);
            }
          }
        });
      });

    // ── 맵/토큰 실시간 동기화 (GM) ── (시트 내 지도 FAB 오버레이용. 독립 지도는 Map.html)
    if (typeof MapSync !== 'undefined') {
      MapSync.start(sessionId, { isGM: true, uid: currentUser.uid });
    }

    // 첫 번째 플레이어 탭 자동 선택
    const uids = Object.keys(_currentSession.players);
    if (uids.length > 0) {
      gmSwitchTab(uids[0]);   // → loadSessionCharacter가 로드 완료 시 _sheetLoadingHide
    } else {
      _showEmptyPartyMessage();
      _sheetLoadingHide();    // 플레이어 없음 = 로드할 시트 없음 → 오버레이 해제
    }
  } catch(e) {
    console.error('[enterGMSessionMode]', e);
    alert('세션 로드 실패: ' + e.message);
    _sheetLoadingHide();
  }
}

// 헤더 로고 자리: 소속 세션명(플레이어) / "세션명 (GM)"(GM) / 미소속 시 기본 로고
function _updateHeaderBrand() {
  var el = document.getElementById('hdr-brand');
  if (!el) return;
  var def = (typeof _defaultBrand !== 'undefined' && _defaultBrand) ? _defaultBrand : 'Pathforge';
  if (_currentSession && _currentSession.name) {
    el.textContent = _isGM ? (_currentSession.name + ' (GM)') : _currentSession.name;
  } else {
    el.textContent = def;
  }
}

function _buildPlayerTabBar() {
  // 상단 플레이어 탭 바 폐지 — GM 시트 전환은 👥 FAB 위젯(_ensureGMSwitchFab)으로 일원화.
  // (이전 버전이 #slot-bar 뒤에 삽입하던 #gm-tab-bar가 남아 있으면 제거)
  const old = document.getElementById('gm-tab-bar');
  if (old) old.remove();
  _updateHeaderBrand();

  const players = _currentSession.players || {};
  const uids = Object.keys(players);
  _gmPlayerTabs = uids.map(uid => ({ uid, displayName: players[uid].displayName || '???' }));

  // 플레이어가 새로 참가했을 때 자동 선택
  if (!_gmActiveTab && uids.length > 0) {
    gmSwitchTab(uids[0]);
  }

  // 플레이어 전환 FAB (👥) — 유일한 전환 UI
  _ensureGMSwitchFab();
}

function gmSwitchTab(uid) {
  if (_gmActiveTab === uid) return;

  // 현재 편집 중인 캐릭터 저장 + 대기 중인 동기화 즉시 적용하지 않고 버림
  if (_gmSyncTimeout) { clearTimeout(_gmSyncTimeout); _gmSyncTimeout = null; }
  _gmPendingData = null;
  if (_gmActiveTab && _loadComplete) {
    sessionSaveNow();
  }

  // 로드 갭 가드: 새 슬롯 비동기 로드 완료 전까지 자동저장 봉쇄(이전 state로 새 슬롯 덮어쓰기 방지)
  _loadComplete = false;
  _baseUpdatedAt = 0; _lastWrittenJson = null;   // 새 캐릭터 기준 버전은 loadSessionCharacter가 재설정

  _gmActiveTab = uid;
  _gmEditTarget = uid;

  // 빈 파티 메시지 제거 + 시트 복원
  _hideEmptyPartyMessage();

  // 동기화 상태 초기화
  var syncEl = document.getElementById('gm-sync-status');
  if (syncEl) syncEl.textContent = '';

  // 탭 바 활성 상태 갱신
  document.querySelectorAll('.gm-tab').forEach(btn => btn.classList.remove('gm-tab-active'));
  const activeBtn = document.querySelector('.gm-tab[onclick*="' + uid + '"]');
  if (activeBtn) activeBtn.classList.add('gm-tab-active');

  // 캐릭터 로드
  loadSessionCharacter(uid);

  // 플레이어 전환 FAB 팝업 active 갱신
  if (typeof _updateGMSwitchPopup === 'function') _updateGMSwitchPopup();

  // 이전 리스너 해제 후 이 캐릭터에 대한 실시간 감시 시작
  _startGMCharListener(uid);
}

let _gmSyncTimeout = null;
let _gmPendingData = null;
let _gmLastSavedData = null; // GM이 플레이어에 저장한 데이터 — onSnapshot 자기 반응 스킵용

function _startGMCharListener(uid) {
  // 기존 리스너 + 디바운스 타이머 해제
  if (_charDocUnsub) { _charDocUnsub(); _charDocUnsub = null; }
  if (_gmSyncTimeout) { clearTimeout(_gmSyncTimeout); _gmSyncTimeout = null; }
  _gmPendingData = null;

  // 플레이어의 개인 슬롯을 감시
  const slotId = _currentSession.players[uid]?.slotId;
  if (!slotId) return;
  _charDocUnsub = db.collection('users').doc(uid)
    .collection(PF_COL.characters).doc(slotId)
    .onSnapshot(doc => {
      if (!doc.exists || !doc.data().data) return;
      if (typeof noteCloudVersion === 'function') noteCloudVersion(doc);   // 동시편집 보호: 최신 버전 추적
      const remoteData = doc.data().data;
      // GM이 방금 저장한 데이터면 스킵 (자기 반응 방지)
      if (remoteData === _gmLastSavedData) return;
      const localData = JSON.stringify(collectData());
      if (remoteData !== localData && _gmActiveTab === uid) {
        // 3초 디바운스 — 플레이어가 편집을 멈출 때까지 대기
        _gmPendingData = remoteData;
        _showGMSyncStatus('pending');
        if (_gmSyncTimeout) clearTimeout(_gmSyncTimeout);
        _gmSyncTimeout = setTimeout(function() {
          if (_gmPendingData && _gmActiveTab === uid) {
            var prev = _loadComplete;
            _loadComplete = false;
            loadData(JSON.parse(_gmPendingData));
            _rebuildAllUI();
            _preserveAndRecalc();
            _loadComplete = prev;
            _flashSyncIndicator();
            _showGMSyncStatus('done');
            _gmPendingData = null;
          }
        }, 3000);
      }
    }, function(err) {
      console.error('[GM charListener]', err);
      _showGMSyncStatus('error');
      // 리스너 끊김 → 재연결 시도
      if (_sessionMode && _currentSession && _gmActiveTab === uid) {
        setTimeout(function() {
          if (_sessionMode && _gmActiveTab === uid) _startGMCharListener(uid);
        }, _RECONNECT_DELAY);
      }
    });
}

// ── recalcAll 시 HP/상태 보존 (동기화 수신 전용) ──
function _preserveAndRecalc() {
  // loadData가 설정한 HP/dying/wounded 값을 보존
  var curEl = document.getElementById('hp-cur');
  var dyingEl = document.getElementById('dying');
  var woundedEl = document.getElementById('wounded');
  var heroEl = document.getElementById('hero-points');
  var savedCur = curEl ? curEl.value : null;
  var savedDying = dyingEl ? dyingEl.value : null;
  var savedWounded = woundedEl ? woundedEl.value : null;
  var savedHero = heroEl ? heroEl.value : null;
  recalcAll();
  // recalcAll → updateHP가 덮어쓴 값을 복원
  if (curEl && savedCur !== null) curEl.value = savedCur;
  if (dyingEl && savedDying !== null) dyingEl.value = savedDying;
  if (woundedEl && savedWounded !== null) woundedEl.value = savedWounded;
  if (heroEl && savedHero !== null) heroEl.value = savedHero;
}

// ── 동기화 인디케이터 ──
function _flashSyncIndicator() {
  const st = document.getElementById('save-status');
  if (st) {
    st.textContent = '동기화됨';
    st.style.color = '#3498db';
    setTimeout(function() {
      if (st.textContent === '동기화됨') { st.textContent = ''; }
    }, 2000);
  }
}

// GM 전용: 동기화 상태 표시 (탭 바 옆)
function _showGMSyncStatus(status) {
  var el = document.getElementById('gm-sync-status');
  if (!el) {
    el = document.createElement('span');
    el.id = 'gm-sync-status';
    el.style.cssText = 'font-size:11px;padding:0 8px;align-self:center;';
    var bar = document.getElementById('gm-tab-bar');
    if (bar) {
      var lobby = bar.querySelector('a[href="GMSheet.html"]');
      if (lobby) bar.insertBefore(el, lobby);
      else bar.appendChild(el);
    } else {
      // 탭 바 폐지(FAB 일원화) — 헤더 액션 영역(톱니 옆)에 표시
      var host = document.querySelector('#header .hdr-actions') || document.getElementById('header');
      if (host) host.insertBefore(el, host.firstChild);
    }
  }
  if (status === 'pending') {
    el.textContent = '⏳ 동기화 대기...';
    el.style.color = 'var(--accent)';
  } else if (status === 'error') {
    el.textContent = '동기화 오류';
    el.style.color = 'var(--red-light)';
  } else if (status === 'done') {
    var now = new Date();
    var time = now.getHours().toString().padStart(2,'0') + ':' + now.getMinutes().toString().padStart(2,'0') + ':' + now.getSeconds().toString().padStart(2,'0');
    el.textContent = time + ' 동기화됨';
    el.style.color = 'var(--green)';
  }
}

// GM이 탭 바에서 플레이어 추방
async function gmKickPlayer(uid, name) {
  if (!_currentSession) return;
  if (!confirm('"' + name + '"을(를) 추방하시겠습니까?\n캐릭터는 해당 플레이어의 개인 슬롯에 그대로 유지됩니다.')) return;
  try {
    // 캐릭터 doc에서 sessionId 제거
    const slotId = _currentSession.players[uid]?.slotId;
    if (slotId) {
      await db.collection('users').doc(uid)
        .collection(PF_COL.characters).doc(slotId).update({
          sessionId: firebase.firestore.FieldValue.delete()
        });
    }
    // 세션 players map에서 제거
    const playerField = 'players.' + uid;
    await db.collection(PF_COL.sessions).doc(_currentSession.id).update({
      [playerField]: firebase.firestore.FieldValue.delete()
    });
    // 추방된 플레이어가 현재 보고 있는 탭이면 다른 탭으로 전환
    if (_gmActiveTab === uid) {
      _gmActiveTab = null;
      _gmEditTarget = null;
      if (_charDocUnsub) { _charDocUnsub(); _charDocUnsub = null; }
      const remaining = Object.keys(_currentSession.players).filter(u => u !== uid);
      if (remaining.length > 0) {
        gmSwitchTab(remaining[0]);
      } else {
        _showEmptyPartyMessage();
      }
    }
  } catch(e) {
    console.error('[gmKickPlayer]', e);
    alert('추방 실패: ' + e.message);
  }
}

function _showEmptyPartyMessage() {
  // 기존 메시지가 있으면 제거
  var old = document.getElementById('gm-empty-msg');
  if (old) old.remove();
  // 시트 전체 숨기기
  var header = document.getElementById('header');
  if (header) header.style.display = 'none';
  var appLayout = document.getElementById('app-layout');
  if (appLayout) appLayout.style.display = 'none';
  // 안내 메시지
  var bar = document.getElementById('gm-tab-bar');
  var anchor = bar || document.getElementById('session-bar') || document.getElementById('slot-bar');
  if (anchor) {
    anchor.insertAdjacentHTML('afterend',
      '<div id="gm-empty-msg" style="text-align:center;padding:80px 20px;color:#666;">' +
        '<p style="font-size:16px;margin-bottom:8px;">아직 참가한 플레이어가 없습니다.</p>' +
        '<p style="font-size:13px;">참가 코드: <strong style="color:#f5c518;font-family:monospace;font-size:18px;letter-spacing:3px;">' + _currentSession.joinCode + '</strong></p>' +
        '<p style="font-size:11px;margin-top:8px;">이 코드를 플레이어에게 공유하세요.</p>' +
      '</div>'
    );
  }
}

function _hideEmptyPartyMessage() {
  var msg = document.getElementById('gm-empty-msg');
  if (msg) msg.remove();
  var header = document.getElementById('header');
  if (header) header.style.display = '';
  var appLayout = document.getElementById('app-layout');
  if (appLayout) appLayout.style.display = '';
}

// ═══════════════════════════════════════════════
//  GM 플레이어 전환 FAB (모바일 + 데스크톱)
// ═══════════════════════════════════════════════
let _gmSwitchPopupOpen = false;

function _ensureGMSwitchFab() {
  if (!_isGM) return;
  var fab = document.getElementById('gm-switch-fab');
  if (!fab) {
    fab = document.createElement('button');
    fab.id = 'gm-switch-fab';
    fab.title = '플레이어 전환';
    fab.onclick = _toggleGMSwitchPopup;
    document.body.appendChild(fab);
  }
  var count = Object.keys(_currentSession.players || {}).length;
  fab.innerHTML = '<pf-icon name=person></pf-icon><span class="gm-fab-badge">' + count + '</span>';
  fab.style.display = 'flex';   // CSS 기본값 display:none 을 인라인으로 덮어 노출 (''로는 none 유지됨)
  _updateGMSwitchPopup();
}

function _toggleGMSwitchPopup() {
  _gmSwitchPopupOpen = !_gmSwitchPopupOpen;
  var popup = document.getElementById('gm-switch-popup');
  if (!popup) {
    popup = document.createElement('div');
    popup.id = 'gm-switch-popup';
    document.body.appendChild(popup);
  }
  popup.classList.toggle('open', _gmSwitchPopupOpen);
  if (_gmSwitchPopupOpen) _updateGMSwitchPopup();
}

function _updateGMSwitchPopup() {
  var popup = document.getElementById('gm-switch-popup');
  if (!popup || !_currentSession) return;
  var players = _currentSession.players || {};
  var uids = Object.keys(players);
  var sessName = (_currentSession.name || '세션');
  var lobbyLink = '<a class="gm-popup-lobby" href="GMSheet.html">← 로비로</a>';
  if (!uids.length) {
    popup.innerHTML = '<div class="gm-popup-header"><pf-icon name=die></pf-icon> ' + sessName + '</div>' +
      '<div style="padding:12px;color:#666;font-size:12px;text-align:center;">참가자 없음</div>' + lobbyLink;
    return;
  }

  // 캐릭터 이름을 비동기로 로드하여 표시
  var html = '<div class="gm-popup-header"><pf-icon name=die></pf-icon> ' + sessName + '</div>';
  uids.forEach(function(uid) {
    var p = players[uid];
    var isActive = uid === _gmActiveTab;
    // 추방은 이 위젯에서 제거 — GM 로비(GMSheet)에서만 가능
    html += '<div class="gm-popup-item' + (isActive ? ' active' : '') + '" onclick="_gmFabSwitchTo(\'' + uid + '\')">' +
      '<span class="gm-popup-who"><span>' + (p.displayName || '???') + '</span>' +
      '<span class="gm-popup-char" id="gm-fab-char-' + uid + '">...</span></span>' +
    '</div>';
  });
  html += lobbyLink;
  popup.innerHTML = html;

  // 캐릭터 이름 비동기 로드 (개인 슬롯에서)
  uids.forEach(function(uid) {
    var slotId = players[uid]?.slotId;
    if (!slotId) { var el2 = document.getElementById('gm-fab-char-' + uid); if (el2) el2.textContent = '슬롯 미지정'; return; }
    db.collection('users').doc(uid)
      .collection(PF_COL.characters).doc(slotId).get().then(function(doc) {
        var el = document.getElementById('gm-fab-char-' + uid);
        if (!el) return;
        if (doc.exists && doc.data().data) {
          try {
            var d = JSON.parse(doc.data().data);
            el.textContent = (d.name || '이름 없음');
          } catch(e) { el.textContent = ''; }
        } else {
          el.textContent = '빈 슬롯';
        }
      }).catch(function() {});
  });
}

function _gmFabSwitchTo(uid) {
  _gmSwitchPopupOpen = false;
  var popup = document.getElementById('gm-switch-popup');
  if (popup) popup.classList.remove('open');
  gmSwitchTab(uid);
}

function _hideGMSwitchFab() {
  var fab = document.getElementById('gm-switch-fab');
  if (fab) fab.style.display = 'none';
  var popup = document.getElementById('gm-switch-popup');
  if (popup) popup.classList.remove('open');
  _gmSwitchPopupOpen = false;
}

// 팝업 바깥 클릭 시 닫기
document.addEventListener('click', function(e) {
  if (!_gmSwitchPopupOpen) return;
  var popup = document.getElementById('gm-switch-popup');
  var fab = document.getElementById('gm-switch-fab');
  if (popup && fab && !popup.contains(e.target) && !fab.contains(e.target)) {
    _gmSwitchPopupOpen = false;
    popup.classList.remove('open');
  }
});

