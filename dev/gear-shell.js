// ════════════════════════════════════════════════════════════
//  GEAR SHELL — 기어(⚙) 메뉴 공유 기능 (다운로드 · 업데이트 로그 · 버그 제보)
//  index.html(플레이어 시트) · GMSheet.html(GM 로비) 공통.
//  모달 CSS·HTML을 스스로 주입하고 window.* 핸들러를 노출한다.
//  의존(있으면 사용, 없으면 우회): window.CHANGELOG, currentUser, db, firebase,
//    PF_ENV, closeGearMenu.
//  이미지 줄이기(PFImage)도 여기 둔다 — 초상과 버그 제보 첨부가 함께 쓴다.
//  CHANGELOG 데이터는 changelog.js(먼저 로드)에서 제공.
// ════════════════════════════════════════════════════════════
(function () {
  'use strict';
  var G = (typeof window !== 'undefined') ? window : this;
  // 호스트 전역 접근 — currentUser/db는 let/const 선언이라 window에 안 붙으므로 bare+typeof로 읽는다.
  function _cu() { try { return (typeof currentUser !== 'undefined') ? currentUser : (G.currentUser || null); } catch (e) { return null; } }
  function _db() { try { return (typeof db !== 'undefined') ? db : (G.db || null); } catch (e) { return null; } }

  // ── 이미지 → base64 (브라우저에서 줄이고 압축) ──
  //  File → Promise<{dataUrl, w, h, quality}>. 긴 변이 maxDim 을 넘으면 비율대로 줄이고,
  //  용량이 상한을 넘으면 JPEG 품질을 단계적으로 낮춘다(Firestore 문서 1MB 제한).
  var IMG_MAX_BYTES = 900 * 1024;
  function resizeImage(file, maxDim, quality) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject('no-file'); return; }
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, maxDim / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
        var cv = document.createElement('canvas');
        cv.width = cw; cv.height = ch;
        cv.getContext('2d').drawImage(img, 0, 0, cw, ch);
        var q = quality, out = cv.toDataURL('image/jpeg', q);
        while (out.length * 0.75 > IMG_MAX_BYTES && q > 0.3) {
          q = Math.round((q - 0.1) * 10) / 10;
          out = cv.toDataURL('image/jpeg', q);
        }
        resolve({ dataUrl: out, w: cw, h: ch, quality: q });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject('img-load-fail'); };
      img.src = url;
    });
  }
  G.PFImage = {
    portrait: function (file) { return resizeImage(file, 256, 0.8); },    // 캐릭터 초상
    attachment: function (file) { return resizeImage(file, 1500, 0.7); }  // 버그 제보 첨부
  };

  // ── 모달 CSS 주입 (1회) ──
  var CSS = ''
    + '#changelog-modal{position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.5);display:none;align-items:center;justify-content:center;padding:16px;}'
    + '#changelog-modal.open{display:flex;}'
    + '#changelog-modal .cl-panel{background:var(--face);border:1px solid var(--rule);border-radius:3px;box-shadow:0 9px 34px #23150666;width:420px;max-width:100%;max-height:85vh;display:flex;flex-direction:column;overflow:hidden;}'
    + '.cl-header{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:var(--leather);color:#ffefc8;--inlay:#aa7439;border-bottom:3px double #c39b55;}'
    + '.cl-title{font:600 16px/1.3 var(--title-face);}'
    + '.cl-close{display:grid;place-items:center;min-width:32px;min-height:32px;background:none;border:0;color:inherit;font-size:18px;cursor:pointer;padding:0;}'
    + '.cl-content{padding:14px 16px;overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1 1 auto;min-height:0;overscroll-behavior:contain;}'
    + '.cl-info{text-align:center;font-size:12px;color:var(--text2);line-height:1.8;padding-bottom:12px;margin-bottom:10px;border-bottom:1px dashed var(--border);}'
    + '.cl-info-row a{color:var(--text2);text-decoration:underline;}'
    + '.cl-info-row a:hover{color:var(--accent);}'
    + '.cl-info-thanks{margin-top:6px;color:var(--text);font-weight:600;}'
    + '.cl-log-head{font-size:11px;font-weight:800;color:var(--accent);text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;}'
    + '.cl-entry{padding:8px 0;border-bottom:1px solid var(--border2);}'
    + '.cl-entry:last-child{border-bottom:none;}'
    + '.cl-entry-head{display:flex;align-items:baseline;gap:8px;margin-bottom:3px;}'
    + '.cl-ver{font-weight:800;color:var(--accent);font-size:13px;}'
    + '.cl-date{font-size:10px;color:#888;}'
    + '.cl-items{margin:0;padding-left:18px;font-size:12.5px;color:var(--text);line-height:1.6;}'
    + '.cl-items li{margin:1px 0;}'
    + '#bugreport-modal{position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.5);display:none;align-items:center;justify-content:center;padding:16px;}'
    + '#bugreport-modal.open{display:flex;}'
    + '#bugreport-modal .br-panel{background:var(--face);border:1px solid var(--rule);border-radius:3px;box-shadow:0 9px 34px #23150666;width:440px;max-width:100%;max-height:88vh;display:flex;flex-direction:column;overflow:hidden;}'
    + '.br-header{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:var(--leather);color:#ffefc8;--inlay:#aa7439;border-bottom:3px double #c39b55;}'
    + '.br-title{font:600 16px/1.3 var(--title-face);}'
    + '.br-close{display:grid;place-items:center;min-width:32px;min-height:32px;background:none;border:0;color:inherit;font-size:18px;cursor:pointer;padding:0;}'
    + '.br-content{padding:14px 16px;overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1 1 auto;min-height:0;overscroll-behavior:contain;}'
    + '.br-intro{font-size:12px;color:var(--text);line-height:1.7;background:var(--bg3);border:1px solid var(--border2);border-left:3px solid var(--accent);border-radius:6px;padding:10px 12px;margin-bottom:14px;}'
    + '.br-label{display:block;font-size:11px;font-weight:700;color:var(--accent);margin:10px 0 4px;}'
    + '.br-opt{font-weight:400;color:var(--text2);}'
    + '.br-input,.br-textarea{width:100%;box-sizing:border-box;background:var(--bg);border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:13px;padding:8px 10px;font-family:inherit;}'
    + '.br-input:focus,.br-textarea:focus{outline:none;border-color:var(--accent);}'
    + '.br-textarea{resize:vertical;line-height:1.6;}'
    // 파일 칸은 브라우저마다 모양과 글이 달라, 감추고 우리 단추(label)로 누르게 한다
    + '.br-file{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;}'
    + '.br-file:focus-visible+.br-pick{outline:2px solid var(--accent);outline-offset:2px;}'
    + '.br-preview{margin-top:8px;}'
    + '.br-preview img{max-width:100%;max-height:180px;border:1px solid var(--border);border-radius:6px;display:block;}'
    + '.br-preview .br-imgmeta{font-size:10px;color:var(--text2);margin-top:3px;}'
    + '.br-status{font-size:12px;text-align:center;margin-top:10px;min-height:16px;line-height:1.5;}'
    + '.br-status.ok{color:#2e9e5b;}'
    + '.br-status.err{color:#d05050;}';

  var MODALS = ''
    + '<div id="changelog-modal" onclick="if(event.target===this)closeChangelog()">'
    +   '<div class="cl-panel">'
    +     '<div class="cl-header"><span class="cl-title"><pf-icon name=scroll></pf-icon> 업데이트 내역</span>'
    +       '<button class="cl-close" onclick="closeChangelog()" aria-label="닫기"><pf-icon name=close></pf-icon></button></div>'
    +     '<div id="changelog-body" class="cl-content"></div>'
    +   '</div>'
    + '</div>'
    + '<div id="bugreport-modal" onclick="if(event.target===this)closeBugReport()">'
    +   '<div class="br-panel">'
    +     '<div class="br-header"><span class="br-title"><pf-icon name=bug></pf-icon> 버그 제보</span>'
    +       '<button class="br-close" onclick="closeBugReport()" aria-label="닫기"><pf-icon name=close></pf-icon></button></div>'
    +     '<div class="br-content">'
    +       '<div class="br-intro">각종 기능은 1인 개발이라 플레이테스트가 충분히 이루어지지 않은 상태라 많은 제보 부탁드립니다. 항상 감사합니다 :)</div>'
    +       '<label class="br-label" for="br-name">제보자 이름</label>'
    +       '<input id="br-name" class="br-input" type="text" maxlength="40" placeholder="닉네임 또는 이름">'
    +       '<label class="br-label" for="br-body">내용</label>'
    +       '<textarea id="br-body" class="br-textarea" rows="6" maxlength="3000" placeholder="어떤 화면에서, 무엇을 하다가, 어떤 문제가 생겼는지 적어주세요. (재현 방법이 있으면 큰 도움이 됩니다)"></textarea>'
    +       '<div class="br-label">첨부 그림 <span class="br-opt">(선택)</span></div>'
    +       '<input id="br-image" class="br-file" type="file" accept="image/*" onchange="_onBugImage(event)">'
    +       '<label class="pf-button br-pick" for="br-image">그림 고르기</label>'
    +       '<div id="br-image-preview" class="br-preview"></div>'
    +       '<div id="br-status" class="br-status"></div>'
    +     '</div>'
    +     '<div class="pf-dialog-foot"><button class="pf-button" onclick="closeBugReport()">취소</button><button id="br-submit" class="pf-button primary" onclick="submitBugReport()">제보 보내기</button></div>'
    +   '</div>'
    + '</div>';

  // 다운로드 창과 모듈 소개 창 (모양은 sheet-components.css)
  MODALS += `<div id="downloads" class="pf-veil hidden" onclick="if(event.target===this)closeDownloads()">
  <div class="pf-dialog" role="dialog" aria-modal="true" aria-labelledby="downloads-title">
    <h3 class="pf-band" id="downloads-title">다운로드</h3>
    <div class="pf-dialog-body">
      <section class="set-sec">
        <h4>Pathforge 웹앱</h4>
        <button class="pf-button" onclick="pfInstallApp()"><pf-icon name=download></pf-icon> 웹앱 설치</button>
      </section>
      <section class="set-sec" id="set-foundry">
        <h4>Foundry 캐릭터</h4>
        <button class="pf-button" onclick="PFExport.download()"><pf-icon name=download></pf-icon> Foundry용 파일 받기</button>
        <button class="pf-button" onclick="closeDownloads();PFImport.pick()"><pf-icon name=upload></pf-icon> Foundry 캐릭터 가져오기</button>
      </section>
      <section class="set-sec">
        <h4>Foundry 모듈</h4>
        <button class="pf-button" onclick="openModuleInfo('system')"><pf-icon name=download></pf-icon> 시스템 번역 모듈 설치 안내</button>
        <button class="pf-button" onclick="openModuleInfo('translation')"><pf-icon name=download></pf-icon> 패스파인더 번역 모듈 설치 안내</button>
        <button class="pf-button" onclick="openModuleInfo('importer')"><pf-icon name=download></pf-icon> 임포터 모듈 설치 안내</button>
      </section>
    </div>
    <div class="pf-dialog-foot"><button class="pf-button" onclick="closeDownloads()">닫기</button></div>
  </div>
</div>
<div id="module-info" class="pf-veil hidden" onclick="if(event.target===this)closeModuleInfo()">
  <div class="pf-dialog" role="dialog" aria-modal="true" aria-labelledby="module-info-title">
    <h3 class="pf-band" id="module-info-title"></h3>
    <div class="pf-dialog-body">
      <section class="set-sec"><p id="module-info-text"></p><ul id="module-info-list"></ul></section>
      <section class="set-sec">
        <h4>매니페스트 주소</h4>
        <input class="pf-input" id="module-info-url" readonly aria-label="매니페스트 주소" onfocus="this.select()">
        <button class="pf-button primary" id="module-info-copy" onclick="copyModuleManifest()">매니페스트 복사</button>
      </section>
      <section class="set-sec"><h4>설치</h4><p>Foundry 첫 화면의 애드온 모듈 → 모듈 설치에서 맨 아래 ‘매니페스트 URL’ 칸에 붙여 넣고 설치를 누릅니다. 그다음 월드의 모듈 관리에서 켭니다.</p></section>
    </div>
    <div class="pf-dialog-foot"><button class="pf-button" onclick="closeModuleInfo()">닫기</button></div>
  </div>
</div>`;

  function _inject() {
    if (document.getElementById('gear-shell-css')) return;
    var st = document.createElement('style'); st.id = 'gear-shell-css'; st.textContent = CSS;
    document.head.appendChild(st);
    var wrap = document.createElement('div'); wrap.innerHTML = MODALS;
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
  }

  // ─────────── 업데이트 로그 ───────────
  var CHANGELOG_SEEN_KEY = 'pf2e_changelog_seen';
  function _log() { return (typeof G.CHANGELOG !== 'undefined' && G.CHANGELOG) ? G.CHANGELOG : []; }
  function _latest() { var c = _log(); return c.length ? c[0].v : 0; }
  function _major() { return String(_latest()).split('.')[0]; }
  function _unseen() {
    try { return String(localStorage.getItem(CHANGELOG_SEEN_KEY) || '') !== String(_latest()); }
    catch (e) { return false; }
  }
  function updateChangelogDot() {
    var unseen = _unseen();
    document.querySelectorAll('.hdr-actions .hdr-gear-btn').forEach(function (b) { b.classList.toggle('has-update', unseen); });
    var d = document.getElementById('gear-changelog-dot');
    if (d) d.style.display = unseen ? '' : 'none';
  }
  function renderChangelog() {
    var body = document.getElementById('changelog-body');
    if (!body) return;
    var esc = function (s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); };
    var html = '<div class="cl-info">'
      + '<div class="cl-info-row">제작자: 네이버 TRPG 카페 Sepi</div>'
      + '<div class="cl-info-row">초기 작업에 Rutz님의 번역을 참고했습니다.</div>'
      + '<div class="cl-info-row">현재 버전: v' + _latest() + '</div>'
      + '<div class="cl-info-thanks">사용해주셔서 감사합니다.</div>'
      + '</div><div class="cl-log-head">버전별 내역</div><div class="cl-log">';
    var maj = _major();
    _log().filter(function (e) { return String(e.v).split('.')[0] === maj; }).forEach(function (e) {
      html += '<div class="cl-entry"><div class="cl-entry-head"><span class="cl-ver">v' + e.v + '</span><span class="cl-date">' + esc(e.date || '') + '</span></div>'
        + '<ul class="cl-items">' + (e.items || []).map(function (it) { return '<li>' + esc(it.replace(/[\p{Extended_Pictographic}\uFE0F] */gu, '')) + '</li>'; }).join('') + '</ul></div>';
    });
    html += '</div>';
    body.innerHTML = html;
  }
  function openChangelog() {
    if (typeof G.closeGearMenu === 'function') G.closeGearMenu();
    var ov = document.getElementById('changelog-modal'); if (!ov) return;
    renderChangelog();
    ov.classList.add('open');
    try { localStorage.setItem(CHANGELOG_SEEN_KEY, String(_latest())); } catch (e) {}
    updateChangelogDot();
  }
  function closeChangelog() {
    var ov = document.getElementById('changelog-modal'); if (ov) ov.classList.remove('open');
  }

  // ─────────── 버그 제보 (Firestore + 이미지 압축) ───────────
  var _bugImageData = null;
  function openBugReport() {
    if (typeof G.closeGearMenu === 'function') G.closeGearMenu();
    var cu = _cu();
    if (!cu) { G.PFUI.notice('버그 제보', '버그 제보는 로그인 후 이용할 수 있습니다.'); return; }
    var ov = document.getElementById('bugreport-modal'); if (!ov) return;
    _bugImageData = null;
    var nameEl = document.getElementById('br-name');
    if (nameEl && !nameEl.value) nameEl.value = cu.displayName || '';
    var bodyEl = document.getElementById('br-body'); if (bodyEl) bodyEl.value = '';
    var imgEl = document.getElementById('br-image'); if (imgEl) imgEl.value = '';
    var prev = document.getElementById('br-image-preview'); if (prev) prev.innerHTML = '';
    var st = document.getElementById('br-status'); if (st) { st.textContent = ''; st.className = 'br-status'; }
    var sub = document.getElementById('br-submit'); if (sub) { sub.disabled = false; sub.textContent = '제보 보내기'; }
    ov.classList.add('open');
  }
  function closeBugReport() {
    var ov = document.getElementById('bugreport-modal'); if (ov) ov.classList.remove('open');
  }
  function _onBugImage(event) {
    var file = event.target.files && event.target.files[0];
    var prev = document.getElementById('br-image-preview');
    if (!file) { _bugImageData = null; if (prev) prev.innerHTML = ''; return; }
    if (prev) prev.innerHTML = '<span style="font-size:11px;color:var(--text2);">그림을 줄이는 중…</span>';
    G.PFImage.attachment(file).then(function (res) {
      _bugImageData = res.dataUrl;
      var kb = Math.round((_bugImageData.length * 0.75) / 1024);
      if (prev) prev.innerHTML = '<img src="' + _bugImageData + '"><div class="br-imgmeta">첨부했습니다. 약 ' + kb + 'KB로 줄였습니다.</div>';
    }).catch(function (err) {
      console.error('[bug-image]', err); _bugImageData = null;
      if (prev) prev.innerHTML = '<span style="font-size:11px;color:#d05050;">그림을 읽지 못했습니다</span>';
    });
  }
  function submitBugReport() {
    var st = document.getElementById('br-status');
    var sub = document.getElementById('br-submit');
    var setStatus = function (msg, cls) { if (st) { st.textContent = msg; st.className = 'br-status' + (cls ? ' ' + cls : ''); } };
    var cu = _cu();
    if (!cu) { setStatus('로그인이 필요합니다.', 'err'); return; }
    var name = ((document.getElementById('br-name') || {}).value || '').trim();
    var body = ((document.getElementById('br-body') || {}).value || '').trim();
    if (!body) { setStatus('내용을 입력해주세요.', 'err'); return; }
    var image = _bugImageData || null;
    if (image && image.length > 920000) { image = null; setStatus('이미지가 너무 커서 제외하고 전송합니다…', ''); }
    if (sub) { sub.disabled = true; sub.textContent = '전송 중…'; }
    var payload = {
      uid: cu.uid,
      reporter: name || (cu.displayName || cu.email || '익명'),
      email: cu.email || null,
      body: body, image: image,
      env: (typeof G.PF_ENV !== 'undefined' ? G.PF_ENV : 'prod'),
      version: String(_latest()),
      ua: navigator.userAgent, page: location.pathname,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    _db().collection('bug_reports').add(payload).then(function () {
      setStatus('제보가 접수되었습니다. 감사합니다! :)', 'ok');
      if (sub) sub.textContent = '전송 완료';
      setTimeout(closeBugReport, 1400);
    }).catch(function (err) {
      console.error('[bug-report]', err);
      setStatus('전송 실패: ' + (err && err.message ? err.message : err), 'err');
      if (sub) { sub.disabled = false; sub.textContent = '다시 시도'; }
    });
  }

  // ─────────── PWA 웹앱 설치 ───────────
  var _deferredInstall = null;
  G.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); _deferredInstall = e; });
  function pfInstallApp() {
    if (_deferredInstall) {
      _deferredInstall.prompt();
      _deferredInstall.userChoice.finally(function () { _deferredInstall = null; });
    } else {
      G.PFUI.notice('웹앱 설치', '이미 설치되었거나 이 브라우저는 자동 설치를 지원하지 않습니다.\n\n아이폰 사파리: 공유 단추에서 ‘홈 화면에 추가’\n안드로이드와 PC 크롬: 주소창 메뉴에서 ‘앱 설치’');
    }
  }

  // ─────────── 다운로드 창 ───────────
  // 창을 열고 닫을 때 초점을 옮기고 되돌린다. 플레이어 설정 창(index.html)도 함께 쓴다.
  let _veilBack = null;
  const PFVeil = {
    open(id) { _veilBack = document.activeElement; const v = document.getElementById(id); v.classList.remove('hidden'); v.querySelector('.pf-dialog-foot .pf-button').focus({ preventScroll: true }); },
    close(id) { document.getElementById(id).classList.add('hidden'); if (_veilBack && _veilBack.focus) _veilBack.focus({ preventScroll: true }); _veilBack = null; }
  };
  function openDownloads() {
    if (typeof G.closeGearMenu === 'function') G.closeGearMenu();
    const ms = document.getElementById('mode-select');
    document.getElementById('set-foundry').hidden = !ms || !ms.classList.contains('hidden');   // 시트를 열었을 때만
    PFVeil.open('downloads');
  }
  function closeDownloads() { PFVeil.close('downloads'); }

  // ── 모듈 소개 창 ── 주소는 늘 최신 판을 가리킨다.
  const _MODULES = {
    system: { id: 'sepi-fvtt-system-translation', name: "Sepi's FVTT System Translation", text: 'Foundry VTT의 기본 화면을 한국어로 바꿉니다. 어떤 게임 시스템에서도 쓸 수 있습니다.',
      list: ['설정, 사이드바, 장면, 토큰, 저널, 전투 추적기 등 기본 프로그램의 문구를 번역합니다.', '설치한 뒤 프로그램 설정의 기본 언어에서 한국어를 고르면 설정 화면도 한국어로 나옵니다.', '게임 시스템의 번역은 들어 있지 않습니다. 패스파인더는 패스파인더 번역 모듈을 함께 쓰세요.', 'Foundry 14판이 필요합니다. 다른 기본 화면 번역 모듈은 끄세요.'] },
    translation: { id: 'sepi-pf2e-pathforge-translation', name: "Sepi's PF2e Pathforge Translation", text: 'Foundry VTT의 패스파인더 2판 시스템을 한국어로 바꿉니다. Pathforge와 같은 번역과 용어를 씁니다.',
      list: ['주문, 재주, 장비, 몬스터, 규칙과 시트 화면을 번역합니다.', '한글 글꼴이 들어 있고 글자 크기를 바꿀 수 있습니다.', '영문 이름을 함께 볼지 고를 수 있습니다.', 'Foundry 14판과 PF2e 시스템이 필요합니다. 다른 패스파인더 번역 모듈은 끄세요.'] },
    importer: { id: 'sepi-pathforge-importer', name: "Sepi's Pathforge Importer", text: 'Pathforge와 Foundry VTT 사이에서 캐릭터를 옮깁니다.',
      list: ['Pathforge에서 받은 파일로 Foundry 캐릭터를 채웁니다.', 'Foundry 캐릭터를 Pathforge용 파일로 받습니다.', '캐릭터 시트 제목 줄의 Pathforge 버튼으로 엽니다.', 'Foundry 14판과 PF2e 시스템이 필요합니다. 패스파인더 번역 모듈을 함께 켜면 한국어로 들어갑니다.', 'MrPrimate의 Pathmuncher(MIT)를 바탕으로 만들었습니다.'] } };
  let _modBack = null;
  function openModuleInfo(key) {
    const m = _MODULES[key], $ = id => document.getElementById('module-info' + id);
    $('-title').textContent = m.name; $('-text').textContent = m.text;
    $('-list').replaceChildren(...m.list.map(t => Object.assign(document.createElement('li'), { textContent: t })));
    $('-url').value = 'https://github.com/sepi-toolbox/' + m.id + '/releases/latest/download/module.json';
    $('-copy').textContent = '매니페스트 복사'; _modBack = document.activeElement;
    $('').classList.remove('hidden'); $('-copy').focus({ preventScroll: true });
  }
  function closeModuleInfo() { document.getElementById('module-info').classList.add('hidden'); if (_modBack) _modBack.focus({ preventScroll: true }); _modBack = null; }
  async function copyModuleManifest() {
    const url = document.getElementById('module-info-url'), btn = document.getElementById('module-info-copy'); let ok = false;
    try { await navigator.clipboard.writeText(url.value); ok = true; } catch (e) { url.select(); try { ok = document.execCommand('copy'); } catch (e2) {} }
    btn.textContent = ok ? '복사했습니다' : '복사하지 못했습니다. 주소를 길게 눌러 복사하세요';
  }
  // Esc는 맨 위의 창 하나만 닫는다
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || document.getElementById('pf-confirm')) return;
    const shown = id => { const v = document.getElementById(id); return v && !v.classList.contains('hidden'); };
    if (shown('module-info')) closeModuleInfo(); else if (shown('downloads')) closeDownloads(); else return;
    e.stopImmediatePropagation();
  });

  // ── 노출 + 초기화 ──
  G.PFVeil = PFVeil; G.openDownloads = openDownloads; G.closeDownloads = closeDownloads;
  G.openModuleInfo = openModuleInfo; G.closeModuleInfo = closeModuleInfo; G.copyModuleManifest = copyModuleManifest;
  G.openChangelog = openChangelog; G.closeChangelog = closeChangelog;
  G.renderChangelog = renderChangelog; G.updateChangelogDot = updateChangelogDot;
  G.openBugReport = openBugReport; G.closeBugReport = closeBugReport;
  G._onBugImage = _onBugImage; G.submitBugReport = submitBugReport;
  G.pfInstallApp = pfInstallApp;

  function _boot() { _inject(); updateChangelogDot(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _boot);
  else _boot();
})();
