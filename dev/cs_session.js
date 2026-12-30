// ═══════════════════════════════════════════════
//  SESSION — 세션 참가(플레이어) · 시트 관리(GM)
// ═══════════════════════════════════════════════
// 세션이 하는 일은 둘뿐이다.
//   플레이어: 참가 코드로 세션에 들어가 자기 슬롯의 캐릭터를 연결한다.
//   GM      : 로비(GMSheet.html)에서 「시트 관리」로 들어와(?gmsession=ID) 참가자의 시트를 보면서 수정을 지시한다(모든 칸).
//             GM 화면은 원본의 사본을 저장하지 않는다. 바꾼 자리만 원본에 적용한다(cs_sync.js 원칙 1·2).
// 세션 만들기·삭제·추방은 로비에서만 한다. 캐릭터를 읽고 쓰는 일은 전부 연동 엔진이 한다
// (cs_save.js 의 openCharacterDoc / CharSync) — 여기서는 "어느 문서를 열지"만 정한다.

/* ── 세션 상태 ── */
let _sessionMode = false;
let _currentSession = null;   // {id, name, joinCode, gmUid, players}
let _isGM = false;

/* ── onSnapshot 리스너 해제 함수 ── */
let _sessionDocUnsub = null;
let _rollsUnsub = null;
let _rollsReady = false;      // 초기 스냅샷 스킵용
let _leavingSession = false;  // 자진 퇴장 중 — 세션 문서 리스너가 추방으로 오인하지 않게
let _sessionRelisten = null;
const _RECONNECT_DELAY = 3000;

const SESSION_CODE_LEN = 6;

function _sessionRef(id) { return db.collection(PF_COL.sessions).doc(id); }
function _charRef(uid, slotId) { return db.collection('users').doc(uid).collection(PF_COL.characters).doc(slotId); }
function _clearSessionIdOn(uid, slotId) {
  return _charRef(uid, slotId).update({ sessionId: firebase.firestore.FieldValue.delete() }).catch(function () {});
}

// ═══════════════════════════════════════════════
//  세션 참가 (플레이어)
// ═══════════════════════════════════════════════
async function joinSession(code) {
  if (!currentUser) { PFUI.notice('로그인 필요', '로그인이 필요합니다.'); return; }
  // 이미 세션 안이면 한 캐릭터가 두 세션에 걸리지 않게 막는다
  if (_sessionMode) { PFUI.notice('세션 참가', '이미 세션에 참가해 있습니다. 먼저 지금 세션에서 나가 주세요.'); return; }
  code = code.toUpperCase().trim();
  if (code.length !== SESSION_CODE_LEN) { PFUI.notice('세션 참가', '참가 코드는 ' + SESSION_CODE_LEN + '자리입니다.'); return; }

  const snap = await db.collection(PF_COL.sessions).where('joinCode', '==', code).get();
  if (snap.empty) { PFUI.notice('세션 참가', '세션을 찾을 수 없습니다.'); return; }

  const doc = snap.docs[0];
  const data = doc.data();
  // 참가 코드로 들어오면 계정이 GM이어도 플레이어로 참가한다(GM은 로비의 「시트 관리」로만).
  _currentSession = { id: doc.id, name: data.name, joinCode: data.joinCode, gmUid: data.gmUid, players: data.players || {} };
  closeSessionModal();
  openCharacterChoiceModal();   // 슬롯을 고르면 그때 참가가 끝난다
}

// 개인 슬롯을 세션에 연결 (캐릭터 복사 없이 슬롯을 그대로 쓴다)
async function selectSlotForSession(slotId) {
  if (!_currentSession || !currentUser) return;
  try {
    // 다른 슬롯으로 참가 중이었다면 그 슬롯의 연결을 푼다
    const prevSlot = _currentSession.players[currentUser.uid]?.slotId;
    if (prevSlot && prevSlot !== slotId) await _clearSessionIdOn(currentUser.uid, prevSlot);
    const playerField = 'players.' + currentUser.uid;
    await _sessionRef(_currentSession.id).update({
      [playerField + '.displayName']: currentUser.displayName || currentUser.email || '???',
      [playerField + '.joinedAt']: firebase.firestore.FieldValue.serverTimestamp(),
      [playerField + '.slotId']: slotId
    });
    await _charRef(currentUser.uid, slotId).set({ sessionId: _currentSession.id }, { merge: true });
    _currentSession.players[currentUser.uid] = { displayName: currentUser.displayName || '???', slotId: slotId };
    closeSessionModal();
    _enterSession();
    await _openSessionCharacter();
    _syncSessionBooks();
  } catch (e) {
    console.error('[selectSlotForSession]', e);
    PFUI.notice('세션 참가 실패', e.message);
  }
}

function _cancelJoin() {
  closeSessionModal();
  if (!_sessionMode) _currentSession = null;
}

// 세션 화면으로 들어간다(플레이어)
function _enterSession() {
  _sessionMode = true; _isGM = false;
  localStorage.setItem(PF_LS('pf2e_sessionId'), _currentSession.id);
  localStorage.setItem(PF_LS('pf2e_sessionRole'), 'player');
  enterSessionUI();
  startSessionListeners();
}

// 내 세션 캐릭터를 연다(같이 쓰는 문서로)
function _openSessionCharacter() {
  const slotId = _currentSession.players[currentUser.uid]?.slotId || currentSlot;
  return openCharacterDoc(currentUser.uid, slotId, {
    shared: true, extra: { sessionId: _currentSession.id }, loader: 'boot',
    before: function () { currentSlot = slotId; localStorage.setItem(PF_LS('pf2e_lastSlot'), slotId); }
  });
}
// 「불러오기」 — 지금 보고 있는 세션 캐릭터를 서버본으로 다시 연다
function reopenSessionCharacter() {
  if (!_currentSession) return;
  if (_isGM) { if (_gmActiveTab) gmSwitchTab(_gmActiveTab, true); return; }
  _openSessionCharacter();
}

// ═══════════════════════════════════════════════
//  세션 복귀 (새로고침/재접속)
// ═══════════════════════════════════════════════
async function restoreSession() {
  const sid = localStorage.getItem(PF_LS('pf2e_sessionId'));
  if (!sid || !currentUser) return false;
  try {
    const doc = await _sessionRef(sid).get();
    const data = doc.exists ? doc.data() : null;
    if (!data || !(data.players && data.players[currentUser.uid])) { clearSessionStorage(); _syncSessionBooks(); return false; }
    _currentSession = { id: doc.id, name: data.name, joinCode: data.joinCode, gmUid: data.gmUid, players: data.players || {} };
    _enterSession();
    _openSessionCharacter().then(_syncSessionBooks);
    return true;
  } catch (e) {
    console.error('[restoreSession]', e);
    clearSessionStorage();
    return false;
  }
}

// 방금 연 캐릭터 문서에 세션 표시가 있으면(다른 기기에서 참가했어도) 세션 화면으로 맞춘다.
// 세션이 이미 없어졌거나 내가 빠져 있으면 남은 표시를 지운다.
async function adoptSessionFromDoc(sid) {
  if (!sid || _sessionMode || !currentUser) return;
  const slotId = currentSlot;
  try {
    const doc = await _sessionRef(sid).get();
    const data = doc.exists ? doc.data() : null;
    const mine = data && data.players && data.players[currentUser.uid];
    if (_sessionMode || slotId !== currentSlot) return;
    if (!mine || mine.slotId !== slotId) { _clearSessionIdOn(currentUser.uid, slotId); return; }
    _currentSession = { id: doc.id, name: data.name, joinCode: data.joinCode, gmUid: data.gmUid, players: data.players || {} };
    _enterSession();
    _syncSessionBooks();
  } catch (e) { console.warn('[adoptSessionFromDoc]', e); }
}

function clearSessionStorage() {
  localStorage.removeItem(PF_LS('pf2e_sessionId'));
  localStorage.removeItem(PF_LS('pf2e_sessionRole'));
}

// ═══════════════════════════════════════════════
//  세션 나가기 (플레이어)
// ═══════════════════════════════════════════════
async function leaveSession() {
  if (!_currentSession || _isGM) return;
  if (!await PFUI.confirm({ title: '세션 나가기', text: '세션을 나갈까요?\n캐릭터는 내 슬롯에 그대로 남습니다.', ok: '나가기' })) return;
  _leavingSession = true;
  try {
    await CharSync.flush();   // 나가기 전에 밀린 변경을 올린다
    const mySlot = _currentSession.players[currentUser.uid]?.slotId;
    if (mySlot) await _clearSessionIdOn(currentUser.uid, mySlot);
    await _sessionRef(_currentSession.id).update({ ['players.' + currentUser.uid]: firebase.firestore.FieldValue.delete() });
  } catch (e) {
    console.error('[leaveSession]', e);
  }
  _exitSession();
}

// 세션에서 빠져 개인 모드로 돌아간다(나가기·추방·세션 삭제 공용)
function _exitSession() {
  stopSessionListeners();
  _sessionMode = false; _currentSession = null; _isGM = false;
  clearSessionStorage();
  exitSessionUI();
  _syncSessionBooks();
}
// 공개할 책은 세션마다 다르다(index.html PF2eBooksSession)
function _syncSessionBooks() { if (window.PF2eBooksSession) window.PF2eBooksSession(_currentSession ? _currentSession.id : ''); }

// ═══════════════════════════════════════════════
//  주사위 공유 (같은 세션 참가자에게 굴림 결과 알림)
// ═══════════════════════════════════════════════
function _startRollSharing(who) {
  if (_rollsUnsub) { _rollsUnsub(); _rollsUnsub = null; }
  const sid = _currentSession.id;
  if (typeof DiceRoller !== 'undefined' && DiceRoller.onRoll) {
    DiceRoller.onRoll(function (entry) {
      if (!_sessionMode || !_currentSession || !currentUser) return;
      _sessionRef(_currentSession.id).collection('rolls').add({
        uid: currentUser.uid, characterName: who(),
        label: entry.label, dice: entry.dice, modifier: entry.modifier || 0,
        total: entry.total, detail: entry.detail || '', isNat20: !!entry.isNat20, isNat1: !!entry.isNat1,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }).catch(function (e) { console.warn('[sessionRoll]', e); });
    });
  }
  _rollsReady = false;
  _rollsUnsub = _sessionRef(sid).collection('rolls').limit(100).onSnapshot(function (snap) {
    if (!_rollsReady) { _rollsReady = true; return; }
    snap.docChanges().forEach(function (change) {
      if (change.type !== 'added') return;
      var data = change.doc.data();
      if (currentUser && data.uid !== currentUser.uid && typeof DiceRoller !== 'undefined') DiceRoller.showRemoteToast(data);
    });
  }, function (e) { console.warn('[rolls listener]', e); });
}

// ═══════════════════════════════════════════════
//  세션 문서 감시
// ═══════════════════════════════════════════════
// 세션 문서가 바뀔 때(참가·퇴장·삭제) 부를 일을 건다. 끊기면 다시 건다.
function _watchSession(onData, onGone) {
  if (_sessionDocUnsub) { _sessionDocUnsub(); _sessionDocUnsub = null; }
  const sid = _currentSession.id;
  _sessionDocUnsub = _sessionRef(sid).onSnapshot(function (doc) {
    if (!_currentSession || _currentSession.id !== sid) return;
    if (!doc.exists) { onGone(); return; }
    const data = doc.data();
    _currentSession.players = data.players || {};
    _currentSession.name = data.name;
    onData(data);
  }, function (err) {
    console.error('[sessionDocListener]', err);
    if (_sessionRelisten) clearTimeout(_sessionRelisten);
    _sessionRelisten = setTimeout(function () {
      _sessionRelisten = null;
      if (_sessionMode && _currentSession && _currentSession.id === sid) _watchSession(onData, onGone);
    }, _RECONNECT_DELAY);
  });
}

function startSessionListeners() {
  if (!_currentSession) return;
  _startRollSharing(function () { return (typeof state !== 'undefined' && state.name) || currentUser.displayName || '???'; });
  _watchSession(function (data) {
    const mine = data.players && data.players[currentUser.uid];
    if (!mine) {                                   // 추방됨
      if (_leavingSession) return;
      _exitSession();
      PFUI.notice('세션', '세션에서 퇴장되었습니다.');
      return;
    }
    updateSessionBar();
    // 다른 기기에서 다른 슬롯으로 다시 참가했다 → 그 슬롯을 연다
    if (mine.slotId && mine.slotId !== currentSlot) _openSessionCharacter();
  }, function () {                                 // GM이 세션을 삭제함
    if (currentSlot && currentUser) _clearSessionIdOn(currentUser.uid, currentSlot);
    _exitSession();
    PFUI.notice('세션', '세션이 종료되었습니다.');
  });
}

function stopSessionListeners() {
  if (_sessionDocUnsub) { _sessionDocUnsub(); _sessionDocUnsub = null; }
  if (_rollsUnsub) { _rollsUnsub(); _rollsUnsub = null; }
  if (_sessionRelisten) { clearTimeout(_sessionRelisten); _sessionRelisten = null; }
  _rollsReady = false;
  _leavingSession = false;
  if (typeof DiceRoller !== 'undefined' && DiceRoller.onRoll) DiceRoller.onRoll(null);
}

// GM이 보던 플레이어가 세션에서 빠지면 그 문서를 더 읽을 수 없다(엔진이 알려 준다)
function _onCharAccessDenied() {
  if (!_isGM) return;
  CharSync.close();
  const st = document.getElementById('save-status');
  if (st) { st.textContent = '이 플레이어가 세션에서 나갔습니다'; st.style.color = 'var(--red-light)'; }
}

// ═══════════════════════════════════════════════
//  UI: 세션 화면 전환 (플레이어)
// ═══════════════════════════════════════════════
function enterSessionUI() {
  const slotBar = document.getElementById('slot-bar');
  if (slotBar) slotBar.style.display = 'none';
  const bar = document.getElementById('session-bar');
  if (bar) bar.style.display = 'flex';
  updateSessionBar();
  const area = document.getElementById('auth-area');
  if (area) {
    area.innerHTML = '<span class="auth-user">' + _esc(currentUser.displayName || currentUser.email) + '</span>' +
      '<button class="btn btn-danger" onclick="leaveSession()">세션 나가기</button>' +
      '<button class="btn btn-ghost" onclick="googleLogout()">로그아웃</button>';
  }
}

function exitSessionUI() {
  const bar = document.getElementById('session-bar');
  if (bar) bar.style.display = 'none';
  _updateHeaderBrand();
  if (!currentUser) return;
  const slotBar = document.getElementById('slot-bar');
  if (slotBar) slotBar.style.display = 'flex';
  updateSlotBar();
  loadSlotNames(currentUser.uid);
  loadFromCloud();   // 같은 슬롯을 개인 문서로 다시 연다
  const area = document.getElementById('auth-area');
  if (area) {
    area.innerHTML = '<span class="auth-user">' + _esc(currentUser.displayName || currentUser.email) + '</span>' +
      '<button class="btn btn-ghost" onclick="loadFromCloud()">불러오기</button>' +
      '<button class="btn btn-green" onclick="if(typeof openJoinSessionModal===\'function\')openJoinSessionModal()">세션 참가</button>' +
      '<button class="btn btn-ghost" onclick="googleLogout()">로그아웃</button>';
  }
}

function updateSessionBar() {
  _updateHeaderBrand();
  const bar = document.getElementById('session-bar');
  if (!bar || !_currentSession || _isGM) return;
  const playerCount = Object.keys(_currentSession.players || {}).length;
  bar.innerHTML =
    '<b>' + _esc(_currentSession.name || '세션') + '</b>' +
    '<span>플레이어로 참가 중, 참가자 ' + playerCount + '명</span>' +
    '<button class="pf-button small" onclick="leaveSession()">세션 나가기</button>';
}
function _esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

// 헤더 로고 자리: 소속 세션명(플레이어) / "세션명 (GM)"(GM) / 미소속 시 기본 로고
function _updateHeaderBrand() {
  var el = document.getElementById('hdr-brand');
  if (!el) return;
  var def = (typeof _defaultBrand !== 'undefined' && _defaultBrand) ? _defaultBrand : 'Pathforge';
  if (_currentSession && _currentSession.name && _sessionMode) el.textContent = _isGM ? (_currentSession.name + ' (GM)') : _currentSession.name;
  else el.textContent = def;
}

// ═══════════════════════════════════════════════
//  UI: 세션 참가 창
// ═══════════════════════════════════════════════
function openJoinSessionModal() {
  if (!currentUser) { PFUI.notice('로그인 필요', '로그인이 필요합니다.'); return; }
  const overlay = _getOrCreateSessionOverlay();
  overlay.innerHTML =
    '<div class="pf-dialog" role="dialog" aria-modal="true" aria-labelledby="session-dialog-title">' +
      '<h3 class="pf-band" id="session-dialog-title">세션 참가</h3>' +
      '<div class="pf-dialog-body">' +
        '<input id="session-code-input" class="pf-input pf-code" type="text" placeholder="참가 코드 (6자리)" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" onkeydown="if(event.key===\'Enter\')joinSession(this.value)">' +
      '</div>' +
      '<div class="pf-dialog-foot">' +
        '<button class="pf-button" onclick="closeSessionModal()">취소</button>' +
        '<button class="pf-button primary" onclick="joinSession(document.getElementById(\'session-code-input\').value)">참가</button>' +
      '</div>' +
    '</div>';
  overlay.classList.remove('hidden');
  setTimeout(() => document.getElementById('session-code-input')?.focus(), 100);
}

function openCharacterChoiceModal() {
  if (!currentUser || !_currentSession) return;
  const overlay = _getOrCreateSessionOverlay();
  overlay.innerHTML =
    '<div class="pf-dialog" role="dialog" aria-modal="true" aria-labelledby="session-dialog-title">' +
      '<h3 class="pf-band" id="session-dialog-title">세션에 참가할 캐릭터 선택</h3>' +
      '<div class="pf-dialog-body list">' +
        '<p class="pf-note">개인 슬롯의 캐릭터를 그대로 세션에서 사용합니다.</p>' +
        '<div id="session-slot-list" class="pf-rows"><p class="pf-note">불러오는 중…</p></div>' +
      '</div>' +
      '<div class="pf-dialog-foot"><button class="pf-button" onclick="_cancelJoin()">취소</button></div>' +
    '</div>';
  overlay.classList.remove('hidden');
  const sid = _currentSession.id;
  // 지금 고치던 내용이 목록의 이름에 반영되도록 먼저 올린다
  CharSync.flush().then(function () {
    return db.collection('users').doc(currentUser.uid).collection(PF_COL.characters).get();
  }).then(snap => {
    const list = document.getElementById('session-slot-list');
    if (!list) return;
    let items = '';
    for (let i = 1; i <= 5; i++) {
      const slotId = 'slot' + i;
      const doc = snap.docs.find(d => d.id === slotId);
      const d = doc ? doc.data() : null;
      let name = null;
      try { name = d && d.data ? (JSON.parse(d.data).fields || {}).name : null; } catch (e) {}
      if (!name && d && d.name && d.name !== '이름 없음') name = d.name;
      if (d && d.sessionId && d.sessionId !== sid) {
        items += '<button class="pf-row" disabled><small>슬롯 ' + i + '</small>' +
          '<span class="pf-row-main"><b>' + _esc(name || '빈 슬롯') + '</b><small>다른 세션 참가 중</small></span></button>';
      } else {
        items += '<button class="pf-row" onclick="selectSlotForSession(\'' + slotId + '\')"><small>슬롯 ' + i + '</small>' +
          '<span class="pf-row-main">' + (name ? '<b>' + _esc(name) + '</b>' : '<small>빈 슬롯 (새 캐릭터)</small>') + '</span></button>';
      }
    }
    list.innerHTML = items;
  }).catch(function (e) {
    console.error('[openCharacterChoiceModal]', e);
    const list = document.getElementById('session-slot-list');
    if (list) list.innerHTML = '<p class="pf-note">슬롯 목록을 불러오지 못했습니다.</p>';
  });
}

function _getOrCreateSessionOverlay() {
  let overlay = document.getElementById('session-modal-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'session-modal-overlay';
    overlay.className = 'pf-veil hidden';
    overlay.addEventListener('click', function (e) { if (e.target === overlay) _cancelJoin(); });
    document.body.appendChild(overlay);
  }
  return overlay;
}

function closeSessionModal() {
  const overlay = document.getElementById('session-modal-overlay');
  if (overlay) overlay.classList.add('hidden');
}

// ═══════════════════════════════════════════════
//  GM 시트 관리 (?gmsession=ID)
// ═══════════════════════════════════════════════
let _gmActiveTab = null;      // 지금 열어 둔 플레이어 uid
let _gmActiveSlot = null;     // 그 플레이어의 슬롯(다른 슬롯으로 바꿔 참가하면 다시 연다)
let _gmSwitching = false;

async function enterGMSessionMode(sessionId) {
  // 세션 조회와 첫 시트가 올라올 때까지 화면을 덮는다(빈 시트가 비치지 않게)
  _showBootLoading('gm');
  try {
    const doc = await _sessionRef(sessionId).get();
    if (!doc.exists) { PFUI.notice('세션', '세션을 찾을 수 없습니다.'); return; }
    const data = doc.data();
    if (data.gmUid !== currentUser.uid) { PFUI.notice('세션', '이 세션의 GM이 아닙니다.'); return; }

    _currentSession = { id: doc.id, name: data.name, joinCode: data.joinCode, gmUid: data.gmUid, players: data.players || {} };
    _sessionMode = true;
    _isGM = true;
    document.body.classList.add('gm-sheet');   // 주사위 위 한 줄을 플레이어 전환 버튼에 내준다

    // 쌓인 굴림 기록 정리(읽기 비용 절감)
    try {
      const oldRolls = await _sessionRef(sessionId).collection('rolls').get();
      if (!oldRolls.empty) {
        const batch = db.batch();
        oldRolls.forEach(d => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (e) { console.warn('[rolls cleanup]', e); }

    const slotBar = document.getElementById('slot-bar');
    if (slotBar) slotBar.style.display = 'none';
    _updateHeaderBrand();

    _startRollSharing(function () { return 'GM'; });
    _watchSession(_onGMPlayersChanged, function () {
      CharSync.close();
      PFUI.notice('세션', '세션이 삭제되었습니다.').then(function () { location.href = 'GMSheet.html'; });
    });
    await _onGMPlayersChanged();
  } catch (e) {
    console.error('[enterGMSessionMode]', e);
    PFUI.notice('세션 로드 실패', e.message);
  } finally {
    _hideBootLoading('gm'); _hideBootLoading('init');
  }
}

// 참가자 목록이 바뀔 때마다: 보던 플레이어가 빠졌거나 슬롯을 바꿨으면 그에 맞춰 다시 연다
function _onGMPlayersChanged() {
  _updateHeaderBrand();
  _ensureGMSwitchFab();
  const players = _currentSession.players || {};
  const uids = Object.keys(players).filter(function (u) { return players[u] && players[u].slotId; });
  if (_gmActiveTab && (!players[_gmActiveTab] || !players[_gmActiveTab].slotId)) {
    // 보던 플레이어가 세션에서 빠졌다 — 그 문서는 이제 쓸 수 없으므로 그냥 닫는다
    CharSync.close();
    _gmActiveTab = null; _gmActiveSlot = null;
  }
  if (!uids.length) { _gmActiveTab = null; _gmActiveSlot = null; CharSync.close(); _showEmptyPartyMessage(); return Promise.resolve(false); }
  if (!_gmActiveTab) return gmSwitchTab(uids[0]);
  if (players[_gmActiveTab].slotId !== _gmActiveSlot) return gmSwitchTab(_gmActiveTab, true);
  return Promise.resolve(true);
}

// 다른 플레이어의 시트로 넘어간다. 지금 시트의 저장이 서버에 올라간 뒤에만 넘어간다.
function gmSwitchTab(uid, force) {
  if (!_currentSession) return Promise.resolve(false);
  if (_gmSwitching) return Promise.resolve(false);          // 전환 중에 또 누른 것은 무시
  const slotId = _currentSession.players[uid]?.slotId;
  if (!slotId) return Promise.resolve(false);
  if (!force && _gmActiveTab === uid && _gmActiveSlot === slotId && CharSync.isOpen()) return Promise.resolve(true);
  _gmSwitching = true;
  _hideEmptyPartyMessage();
  return openCharacterDoc(uid, slotId, {
    shared: true, extra: { sessionId: _currentSession.id }, loader: 'mini',
    before: function () { _gmActiveTab = uid; _gmActiveSlot = slotId; _updateGMSwitchPopup(); }
  }).then(function (ok) { _gmSwitching = false; _updateGMSwitchPopup(); return _gmRecheckAfterSwitch(ok); },
          function (e) { _gmSwitching = false; console.error('[gmSwitchTab]', e); return _gmRecheckAfterSwitch(false); });
}

// 전환하는 사이 참가자 목록이 바뀌었을 수 있다(전환 중에는 그 알림을 처리하지 않았으므로 여기서 다시 맞춘다)
function _gmRecheckAfterSwitch(ok) {
  if (!_currentSession || !_isGM || !_gmActiveTab) return ok;
  const p = (_currentSession.players || {})[_gmActiveTab];
  if (p && p.slotId === _gmActiveSlot) return ok;   // 그대로다
  return _onGMPlayersChanged();
}

function _showEmptyPartyMessage() {
  var old = document.getElementById('gm-empty-msg');
  if (old) old.remove();
  var header = document.getElementById('header');
  if (header) header.style.display = 'none';
  var appLayout = document.getElementById('app-layout');
  if (appLayout) appLayout.style.display = 'none';
  var anchor = document.getElementById('session-bar') || document.getElementById('slot-bar');
  if (anchor) {
    anchor.insertAdjacentHTML('afterend',
      '<div id="gm-empty-msg"><div class="pf-dialog">' +
        '<h3 class="pf-band">' + _esc(_currentSession.name || '세션') + '</h3>' +
        '<div class="pf-dialog-body" style="align-items:center;text-align:center;">' +
          '<p>아직 참가한 플레이어가 없습니다.<br>아래 참가 코드를 플레이어에게 알려 주세요.</p>' +
          '<strong class="pf-code">' + _esc(_currentSession.joinCode) + '</strong>' +
        '</div>' +
        '<div class="pf-dialog-foot"><a class="pf-button" href="GMSheet.html" onclick="return _gmToLobby(event)"><pf-icon name=back></pf-icon> 로비로</a></div>' +
      '</div></div>'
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
//  GM 플레이어 전환 버튼 (모바일 + 데스크톱)
// ═══════════════════════════════════════════════
let _gmSwitchPopupOpen = false;

function _ensureGMSwitchFab() {
  if (!_isGM) return;
  var fab = document.getElementById('gm-switch-fab');
  if (!fab) {
    fab = document.createElement('button');
    fab.id = 'gm-switch-fab';
    fab.title = '플레이어 전환';
    fab.setAttribute('aria-label', '플레이어 전환');
    fab.onclick = _toggleGMSwitchPopup;
    document.body.appendChild(fab);
  }
  var count = Object.keys(_currentSession.players || {}).length;
  fab.innerHTML = '<pf-icon name=person></pf-icon><span class="gm-fab-badge">' + count + '</span>';
  fab.style.display = 'flex';   // CSS 기본값 display:none 을 인라인으로 덮어 노출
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
  var head = '<div class="pf-band">' + _esc(_currentSession.name || '세션') + '</div>';
  // 규칙 찾기는 새 탭 — 보고 있던 시트를 닫지 않는다
  var lobbyLink = '<a class="pf-row" href="Rules.html" target="pf-rules"><pf-icon name=book></pf-icon> 규칙 찾기</a>' +
    '<a class="pf-row" href="GMSheet.html" onclick="return _gmToLobby(event)"><pf-icon name=back></pf-icon> 로비로</a>';
  if (!uids.length) {
    popup.innerHTML = head + '<p class="pf-note">참가자 없음</p>' + lobbyLink;
    return;
  }
  var html = head;
  uids.forEach(function (uid) {
    var p = players[uid];
    // 추방은 로비(GMSheet)에서만
    html += '<button class="pf-row' + (uid === _gmActiveTab ? ' on' : '') + '" onclick="_gmFabSwitchTo(\'' + PFUI.arg(uid) + '\')">' +
      '<span class="pf-row-main"><b>' + _esc(p.displayName || '???') + '</b>' +
      '<small id="gm-fab-char-' + PFUI.attr(uid) + '">…</small></span>' +
    '</button>';
  });
  popup.innerHTML = html + lobbyLink;

  // 캐릭터 이름 (각자의 개인 슬롯에서)
  uids.forEach(function (uid) {
    var slotId = players[uid]?.slotId;
    var el0 = document.getElementById('gm-fab-char-' + uid);
    if (!slotId) { if (el0) el0.textContent = '슬롯 미지정'; return; }
    _charRef(uid, slotId).get().then(function (doc) {
      var el = document.getElementById('gm-fab-char-' + uid);
      if (!el) return;
      if (doc.exists && doc.data().data) {
        try { el.textContent = (JSON.parse(doc.data().data).fields || {}).name || '이름 없음'; } catch (e) { el.textContent = ''; }
      } else el.textContent = '빈 슬롯';
    }).catch(function () {});
  });
}

function _gmFabSwitchTo(uid) {
  _gmSwitchPopupOpen = false;
  var popup = document.getElementById('gm-switch-popup');
  if (popup) popup.classList.remove('open');
  gmSwitchTab(uid);
}

// 로비로 돌아가기 — 밀린 저장을 올린 뒤에 떠난다
function _gmToLobby(ev) {
  if (ev) ev.preventDefault();
  CharSync.close({ flush: true, strict: true }).then(async function (ok) {
    if (!ok && !await PFUI.confirm({ title: '저장 실패', text: '바꾼 내용을 서버에 저장하지 못했습니다.\n저장하지 않고 로비로 갈까요?', ok: '로비로', danger: true })) return;
    CharSync.close();
    location.href = 'GMSheet.html';
  });
  return false;
}
