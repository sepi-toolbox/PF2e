const _catKo = {ancestry:'혈통',class:'클래스',general:'일반',skill:'기술',archetype:'원형',bard:'바드',cleric:'클레릭',druid:'드루이드',fighter:'파이터',ranger:'레인저',rogue:'로그',witch:'위치',wizard:'위저드'};

// ═══════════════════════════════════════════════
//  REST & CONDITION MODALS
// ═══════════════════════════════════════════════

function openRestModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'rest';
  document.getElementById('modal-title').textContent = '휴식 Rest';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = 'none';
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = 'none';

  const conMod = Math.max(1, getMod('con'));
  const lv = getLevel();
  const hpRecover = conMod * lv;

  const container = document.getElementById('modal-options');
  container.innerHTML = `<div style="padding:16px;">
    <p style="font-size:12px;color:var(--text2);line-height:1.6;margin-bottom:12px;border-left:3px solid var(--accent);padding-left:10px;">
      캐릭터는 매일 8시간의 수면이 필요합니다. 휴식은 보통 밤에 하지만, 낮에도 같은 효과를 얻습니다. 24시간에 한 번만 휴식 효과를 받을 수 있습니다.
    </p>
    <div style="display:flex;flex-direction:column;gap:8px;">
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text);cursor:pointer;">
        <input type="checkbox" id="rest-hp" checked style="accent-color:var(--accent);width:18px;height:18px;">
        HP를 건강 수정치 × 레벨만큼 회복 (${hpRecover} HP)${getHeritageEffects(state.selectedHeritage).restBonusHp ? ` + 언덕 하플링 보너스 (${lv} HP)` : ''}
      </label>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text);cursor:pointer;">
        <input type="checkbox" id="rest-fatigue" checked style="accent-color:var(--accent);width:18px;height:18px;">
        피로(Fatigued) 상태 해제
      </label>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text);cursor:pointer;">
        <input type="checkbox" id="rest-doomed" checked style="accent-color:var(--accent);width:18px;height:18px;">
        파멸(Doomed)과 탈진(Drained) 수치 1 감소
      </label>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text);cursor:pointer;">
        <input type="checkbox" id="rest-spells" checked style="accent-color:var(--accent);width:18px;height:18px;">
        주문 슬롯 회복
      </label>
    </div>
    ${_restDailyOn() ? _restDailyHtml() : (_hasAncestralLongevity() ? `
    <div style="margin-top:12px;padding:10px;background:var(--bg3);border:1px solid var(--accent);border-radius:4px;">
      <div style="font-size:12px;color:var(--accent);font-weight:600;margin-bottom:6px;">📜 조상의 장수 — 임시 기술 숙련</div>
      <div style="font-size:11px;color:var(--text2);margin-bottom:8px;">준비 시 선택한 기술 1개에 임시 숙련됨을 부여합니다. 다음 휴식까지 지속됩니다.</div>
${_chipSel(`      <select id="rest-ancestral-skill" style="width:100%;padding:6px;background:var(--bg4);color:var(--text);border:1px solid var(--border2);border-radius:4px;font-size:12px;">
        <option value="">기술 선택...</option>
        ${SKILLS.filter(s => {
          if (s.isLore) return false;
          const baseRank = parseInt(document.getElementById('sk-prof-'+s.id)?.value||0);
          const featRank = state._fb?.skills?.[s.id]?.min_rank || 0;
          return Math.max(baseRank, featRank) < 2;
        }).map(s => `<option value="${s.id}" ${state.tempSkillTrained===s.id?'selected':''}>${s.name}</option>`).join('')}
      </select>`)}
      ${_hasExpertLongevity() ? `
      <div style="margin-top:8px;border-top:1px solid var(--border);padding-top:8px;">
        <div style="font-size:11px;color:var(--accent);font-weight:600;margin-bottom:4px;">전문가의 장수 — 임시 전문가</div>
        <div style="font-size:10px;color:var(--text2);margin-bottom:4px;">이미 숙련된 기술 1개를 임시 전문가로 올립니다.</div>
${_chipSel(`        <select id="rest-expert-skill" style="width:100%;padding:6px;background:var(--bg4);color:var(--text);border:1px solid var(--border2);border-radius:4px;font-size:12px;">
          <option value="">기술 선택...</option>
          ${SKILLS.filter(s => {
            if (s.isLore) return false;
            const baseRank = parseInt(document.getElementById('sk-prof-'+s.id)?.value||0);
            return baseRank >= 2 && baseRank < 4;
          }).map(s => `<option value="${s.id}" ${state.tempSkillExpert===s.id?'selected':''}>${s.name}</option>`).join('')}
        </select>`)}
      </div>` : ''}
    </div>` : '')}
    ${_hasGnomeObsession() ? `
    <div style="margin-top:12px;padding:10px;background:var(--bg3);border:1px solid var(--accent);border-radius:4px;">
      <div style="font-size:12px;color:var(--accent);font-weight:600;margin-bottom:6px;">🔍 집착적 연구 — 주제 변경</div>
      <div style="font-size:11px;color:var(--text2);margin-bottom:8px;">집착할 지식 분야를 변경합니다.</div>
      <input id="rest-obsession-topic" type="text" value="${_getObsessionTopic()}" placeholder="새 지식 분야..." style="width:100%;padding:6px;background:var(--bg4);color:var(--text);border:1px solid var(--border2);border-radius:4px;font-size:12px;">
    </div>` : ''}
    <div style="display:flex;gap:8px;margin-top:16px;">
      <button onclick="applyRest()" style="flex:1;padding:10px;background:var(--accent);color:#000;border:none;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;">적용</button>
      <button onclick="closeModal()" style="padding:10px 20px;background:var(--bg4);color:var(--text2);border:1px solid var(--border2);border-radius:4px;font-size:13px;cursor:pointer;">취소</button>
    </div>
  </div>`;

  const detail = document.getElementById('modal-detail');
  if (detail) detail.innerHTML = '';
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) listEl.style.display = '';
}

// 재주 식별은 slug 기준(featSlug가 저장 id/이름을 카탈로그 slug로 해소) — 이름 편집에도 안전.
// 과거 하드코딩 한글명 매칭은 번역 갱신으로 이름이 드리프트하면 조용히 오작동함(예 '이세계 통찰'→'초월적 통찰력').
function _ownedFeatsFlat() { return Object.values(state.feats).flat().filter(Boolean); }
function _hasFeatSlug(slug) { return _ownedFeatsFlat().some(f => featSlug(f) === slug); }
function _findOwnedFeatBySlug(slug) { return _ownedFeatsFlat().find(f => featSlug(f) === slug); }

// 매일 준비 때 다시 고르는 효과: 조상의 장수·전문가의 장수·고대의 기억처럼 기술 하나를 골라 다음 준비 때까지 숙련되는 것.
//   재주 이름을 여기 적지 않는다. 계산 코어가 재주의 규칙에서 찾아 준 목록(daily)을 그대로 그린다.
function _restDailyOn() { return typeof PFBridge !== 'undefined' && PFBridge.enabled && !!PFBridge.current(); }
function _restDailyHtml() {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const seen = new Set();
  return _coreToggleList().filter(t => t.daily && !seen.has(t.option) && seen.add(t.option)).map(t => `
    <div style="margin-top:12px;padding:10px;background:var(--bg3);border:1px solid var(--accent);border-radius:4px;">
      <div style="font-size:12px;color:var(--accent);font-weight:600;margin-bottom:6px;">${esc(t.label)} — 오늘의 기술</div>
      <div style="font-size:11px;color:var(--text2);margin-bottom:8px;">매일 준비 때 기술 하나를 고릅니다. 다음 준비 때까지 이어집니다.</div>
${_chipSel(`      <select class="rest-daily" data-opt="${esc(t.option)}" style="width:100%;padding:6px;background:var(--bg4);color:var(--text);border:1px solid var(--border2);border-radius:4px;font-size:12px;">
        <option value="">기술 선택...</option>
        ${(t.suboptions || []).map(o => `<option value="${esc(o.value)}"${o.value === t.sub ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}
      </select>`)}
    </div>`).join('');
}

function _hasGnomeObsession() {
  return _hasFeatSlug('gnome-obsession');
}
function _getObsessionTopic() {
  const f = _findOwnedFeatBySlug('gnome-obsession');
  return f?.choice || '';
}

function _hasExpertLongevity() {
  return _hasFeatSlug('expert-longevity');
}

function _hasAncestralLongevity() {
  return _hasFeatSlug('ancestral-longevity');
}

function applyRest() {
  if (document.getElementById('rest-hp')?.checked) {
    const conMod = Math.max(1, getMod('con'));
    const lv = getLevel();
    const hillockBonus = getHeritageEffects(state.selectedHeritage).restBonusHp ? lv : 0;
    const recover = conMod * lv + hillockBonus;
    const curEl = document.getElementById('hp-cur');
    const maxEl = document.getElementById('hp-max');
    if (curEl && maxEl) {
      const maxHp = parseInt(maxEl.value || 0);
      curEl.value = Math.min(maxHp, parseInt(curEl.value || 0) + recover);
    }
  }
  if (document.getElementById('rest-fatigue')?.checked) {
    const _f = _condName('fatigued'); if (state.conditions[_f]) state.conditions[_f] = 0;
  }
  if (document.getElementById('rest-doomed')?.checked) {
    const _d = _condName('doomed'), _dr = _condName('drained');
    if (state.conditions[_d] > 0) state.conditions[_d] = Math.max(0, state.conditions[_d] - 1);
    if (state.conditions[_dr] > 0) state.conditions[_dr] = Math.max(0, state.conditions[_dr] - 1);
  }
  if (document.getElementById('rest-spells')?.checked) {
    // 주문 슬롯 사용 초기화
    state.spellSlotsUsed = {};
    if (typeof xcastRestAll === 'function') xcastRestAll();
    state.divineFontUsed = 0;
    // 선천 주문 사용 초기화
    state.innateSpellsUsed = {};
  }
  // 매일 준비 때 고르는 효과(계산 코어의 목록)
  document.querySelectorAll('#modal-options .rest-daily').forEach(sel => _setCoreToggleSub(sel.dataset.opt, sel.value));
  // 조상의 장수 임시 숙련 (계산 코어를 끈 경우의 옛 칸)
  const ancestralSel = document.getElementById('rest-ancestral-skill');
  if (ancestralSel) {
    state.tempSkillTrained = ancestralSel.value || null;
  }
  // 집착적 연구 주제 변경
  const obsInput = document.getElementById('rest-obsession-topic');
  if (obsInput && obsInput.value.trim()) {
    const newTopic = obsInput.value.trim();
    const obsFeat = _findOwnedFeatBySlug('gnome-obsession');
    if (obsFeat) obsFeat.choice = newTopic;
  }
  // 전문가의 장수 임시 전문가
  const expertSel = document.getElementById('rest-expert-skill');
  if (expertSel) {
    state.tempSkillExpert = expertSel.value || null;
  }
  updateHpGauge();
  buildConditions();
  renderSpells();
  recalcAll();
  save();
  closeModal();
}

function openConditionModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'condition-pick';
  document.getElementById('modal-title').textContent = '상태이상 추가';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = '';
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  // footer: 닫기만
  const footer = document.querySelector('#modal-overlay .modal-footer');
  if (footer) footer.innerHTML = '<button class="btn btn-cancel" onclick="closeModal()">닫기</button>';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = 'none';
  // PC: 리스트+디테일 모두 표시
  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.display = ''; listEl.style.width = ''; listEl.style.borderRight = ''; }
  const detail = document.getElementById('modal-detail');
  if (detail) { detail.style.display = ''; detail.innerHTML = '<div class="modal-detail-empty">상태이상을 선택하면 상세 정보가 표시됩니다.</div>'; }

  renderConditionList();
}

function renderConditionList() {
  const q = document.getElementById('modal-search')?.value?.toLowerCase() || '';
  const container = document.getElementById('modal-options');
  container.innerHTML = '';

  CONDITIONS_DATA.forEach(c => {
    if (c.id === 'broken') return; // 장비 상태이므로 제외
    if (c.class_only && !(state.selectedClass && state.selectedClass.id === c.class_only)) return;  // 클래스 전용(저주에 묶인=오라클)
    if (q && !c.name.includes(q) && !c.en.toLowerCase().includes(q)) return;
    const row = document.createElement('div');
    row.className = 'opt-row';
    row.style.cursor = 'pointer';
    const current = state.conditions[c.name] || 0;
    const isActive = c.valued ? current > 0 : current;
    row.innerHTML = `
      <div class="opt-row-icon" style="${isActive ? 'background:var(--red-bg);color:var(--red-light);' : ''}">${isActive ? '⚠' : '◻'}</div>
      <div style="flex:1;">
        <div class="opt-row-name">${c.name} <span style="color:var(--text2);font-size:10px;">${c.en}</span></div>
        <div style="font-size:10px;color:var(--text2);margin-top:2px;">${c.desc.substring(0, 60)}...</div>
      </div>
      ${isActive ? '<span style="color:var(--red-light);font-size:11px;font-weight:600;">' + (c.valued ? current : '활성') + '</span>' : ''}`;
    row.onclick = () => {
      const curVal = state.conditions[c.name] || 0;
      const statusText = c.valued ? `현재 수치: ${curVal}` + (c.max ? ` / ${c.max}` : '') : (curVal ? '활성' : '비활성');
      const btnHtml = `<div style="display:flex;gap:6px;margin-top:12px;">
        <button onclick="event.stopPropagation();toggleCondFromModal('${c.name}',1)" style="flex:1;padding:8px;background:var(--red-bg);color:var(--red-light);border:1px solid var(--red);border-radius:4px;cursor:pointer;font-size:12px;">${c.valued ? '+1 증가' : '적용'}</button>
        <button onclick="event.stopPropagation();toggleCondFromModal('${c.name}',-1)" style="flex:1;padding:8px;background:var(--bg4);color:var(--text2);border:1px solid var(--border2);border-radius:4px;cursor:pointer;font-size:12px;">${c.valued ? '-1 감소' : '해제'}</button>
      </div>`;

      if (window.innerWidth > 900) {
        // PC: 디테일 패인에 표시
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

  // 모바일 아코디언용: 검색 이벤트 연결
  const searchEl = document.getElementById('modal-search');
  if (searchEl && !searchEl._condBound) {
    searchEl.addEventListener('input', renderConditionList);
    searchEl._condBound = true;
  }
}

function openResetModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'reset-confirm';
  document.getElementById('modal-title').textContent = '⚠ 슬롯 초기화';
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

  const slot = typeof currentSlot !== 'undefined' ? currentSlot : 'slot1';
  const container = document.getElementById('modal-options');
  container.innerHTML = `<div style="padding:20px;text-align:center;">
    <div style="font-size:14px;color:var(--red-light);font-weight:700;margin-bottom:12px;">현재 슬롯 (${slot})의 모든 데이터를 삭제합니다</div>
    <div style="font-size:12px;color:var(--text2);margin-bottom:16px;line-height:1.6;">
      이 작업은 되돌릴 수 없습니다.<br>
      혈통, 클래스, 재주, 주문, 장비 등 모든 데이터가 초기화됩니다.
    </div>
    <label style="display:flex;align-items:center;justify-content:center;gap:8px;font-size:13px;color:var(--text);cursor:pointer;margin-bottom:16px;">
      <input type="checkbox" id="reset-confirm-check" onchange="document.getElementById('reset-confirm-btn').disabled=!this.checked" style="accent-color:var(--red);width:18px;height:18px;">
      삭제에 동의합니다
    </label>
    <div style="display:flex;gap:8px;justify-content:center;">
      <button id="reset-confirm-btn" disabled onclick="executeReset()" style="padding:10px 24px;background:var(--red);color:#fff;border:none;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;opacity:0.5;">삭제</button>
      <button onclick="closeModal()" style="padding:10px 24px;background:var(--bg4);color:var(--text2);border:1px solid var(--border2);border-radius:4px;font-size:13px;cursor:pointer;">취소</button>
    </div>
  </div>`;

  // 체크박스 상태에 따라 버튼 opacity 변경
  const check = document.getElementById('reset-confirm-check');
  const btn = document.getElementById('reset-confirm-btn');
  if (check && btn) {
    check.onchange = () => {
      btn.disabled = !check.checked;
      btn.style.opacity = check.checked ? '1' : '0.5';
    };
  }
}

function executeReset() {
  // ⚠ 클라우드 슬롯을 먼저 삭제한 뒤 리로드해야 함. (구버전은 location.reload()를 먼저 호출해 삭제가 리로드에
  //   중단됨 → 저장본이 안 지워지고 리로드 시 그대로 되살아나던 버그. "초기화해도 캐릭터가 남는" 원인.)
  if (typeof currentUser !== 'undefined' && currentUser && typeof currentSlot !== 'undefined' && currentSlot) {
    firebase.firestore().collection('users').doc(currentUser.uid).collection(PF_COL.characters).doc(currentSlot)
      .delete().then(() => location.reload()).catch(() => location.reload());
  } else {
    location.reload();
  }
}

function openSpeedModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'speed-edit';
  document.getElementById('modal-title').textContent = '이동 속도 관리';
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

  if (!state.extraSpeeds) state.extraSpeeds = {};
  const baseSpeed = document.getElementById('speed')?.value || '25';
  const inputStyle = 'width:60px;background:var(--bg3);border:1px solid var(--border2);color:var(--text);padding:6px;border-radius:4px;font-size:14px;text-align:center;';
  const types = [['climb','등반 🧗'],['swim','수영 🏊'],['fly','비행 🕊'],['burrow','굴착 ⛏']];

  // 이동 속도의 계산 내역(계산 코어) — 우측 detail 패널에 표시
  const detailEl = document.getElementById('modal-detail');
  let _spS = null; try { _spS = (typeof PFBridge !== 'undefined') ? PFBridge.current() : null; } catch (e) { _spS = null; }
  if (detailEl && _spS) {
    const land = _spS.speeds.land || { value: 0, mods: [] };
    const mods = (land.mods || []).filter(m => m.enabled !== false && m.value);
    const TYPE_KO = { circumstance: '상황', status: '상태', item: '아이템', untyped: '', ability: '' };
    const row = (l, v) => `<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13px"><span>${l}</span><strong>${v}</strong></div>`;
    detailEl.innerHTML = `<div style="padding:16px;">
        <div style="color:var(--accent);font-size:14px;font-weight:600;margin-bottom:10px">⚡ 이동 속도 계산</div>
        ${mods.map(m => row(String(m.label || m.slug || '').replace(/</g, '&lt;') + (TYPE_KO[m.type] ? ' <span style="color:#888;font-size:11px">' + TYPE_KO[m.type] + '</span>' : ''), (m.value > 0 ? '+' : '') + m.value)).join('')}
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);">${row('합계', land.value + '피트')}</div>
      </div>`;
  }

  const container = document.getElementById('modal-options');
  container.innerHTML = `<div style="padding:16px;">
    <div style="border:1px solid var(--border);border-radius:6px;padding:12px;margin-bottom:12px;">
      <div style="font-size:12px;color:var(--text2);margin-bottom:6px;">🏃 기본 이동 속도</div>
      <div style="display:flex;align-items:center;gap:6px;">
        <input type="number" id="speed-edit-base" value="${baseSpeed}" min="0" onkeydown="if(event.key==='Enter')applySpeedChanges()" style="${inputStyle}">
        <span style="font-size:12px;color:var(--text2);">피트</span>
      </div>
    </div>
    ${types.map(([key, label]) => `
    <div style="border:1px solid var(--border);border-radius:6px;padding:12px;margin-bottom:8px;">
      <div style="font-size:12px;color:var(--text2);margin-bottom:6px;">${label} 속도</div>
      <div style="display:flex;align-items:center;gap:6px;">
        <input type="number" id="speed-edit-${key}" value="${state.extraSpeeds[key]||0}" min="0" onkeydown="if(event.key==='Enter')applySpeedChanges()" style="${inputStyle}">
        <span style="font-size:12px;color:var(--text2);">피트 (0 = 없음)</span>
      </div>
    </div>`).join('')}
    <button onclick="applySpeedChanges()" style="width:100%;padding:10px;background:var(--accent);color:#000;border:none;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;margin-top:8px;">적용</button>
  </div>`;
}

function applySpeedChanges() {
  const base = parseInt(document.getElementById('speed-edit-base')?.value || 25);
  document.getElementById('speed').value = base;
  if (!state.extraSpeeds) state.extraSpeeds = {};
  ['climb','swim','fly','burrow'].forEach(key => {
    const val = parseInt(document.getElementById('speed-edit-'+key)?.value || 0);
    state.extraSpeeds[key] = val > 0 ? val : 0;
  });
  syncAllProfRanks();
  save();
  closeModal();
}

function openHpModal() {
  const cur = parseInt(document.getElementById('hp-cur').value)||0;
  const max = parseInt(document.getElementById('hp-max').value)||0;
  const temp = parseInt(document.getElementById('hp-temp').value)||0;

  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'hp-edit';
  document.getElementById('modal-title').textContent = 'HP 관리';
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
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;">❤️ 회복</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="hp-heal-val" min="0" value="0" onkeydown="if(event.key==='Enter')applyHpHeal()" style="${inputStyle}">
          <button onclick="applyHpHeal()" style="padding:8px 16px;background:var(--green);color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;font-weight:600;">확인</button>
        </div>
      </div>
      <div style="border:1px solid var(--border);border-radius:6px;padding:12px;">
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;">⚔️ 피해</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="hp-dmg-val" min="0" value="0" onkeydown="if(event.key==='Enter')applyHpDamage()" style="${inputStyle}">
          <button onclick="applyHpDamage()" style="padding:8px 16px;background:var(--red);color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;font-weight:600;">확인</button>
        </div>
      </div>
      <div style="border:1px solid var(--border);border-radius:6px;padding:12px;">
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;">🔧 HP 직접 설정</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="hp-set-val" min="0" value="${cur}" onkeydown="if(event.key==='Enter')applyHpSet()" style="${inputStyle}">
          <button onclick="applyHpSet()" style="padding:8px 16px;background:var(--bg4);color:var(--text);border:1px solid var(--border2);border-radius:4px;cursor:pointer;font-size:13px;">확인</button>
        </div>
      </div>
      <div style="border:1px solid var(--border);border-radius:6px;padding:12px;">
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;">🛡 임시 HP 설정</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="hp-temp-set" min="0" value="${temp}" onkeydown="if(event.key==='Enter')applyHpTemp()" style="${inputStyle}">
          <button onclick="applyHpTemp()" style="padding:8px 16px;background:var(--bg4);color:var(--text);border:1px solid var(--border2);border-radius:4px;cursor:pointer;font-size:13px;">확인</button>
        </div>
      </div>
    </div>
  </div>`;
}

function applyHpHeal() {
  const val = parseInt(document.getElementById('hp-heal-val').value)||0;
  if (val <= 0) return;
  const curEl = document.getElementById('hp-cur');
  const max = parseInt(document.getElementById('hp-max').value)||0;
  curEl.value = Math.min(max, (parseInt(curEl.value)||0) + val);
  updateHpGauge(); save(); closeModal();
}

function applyHpDamage() {
  const val = parseInt(document.getElementById('hp-dmg-val').value)||0;
  if (val <= 0) return;
  const curEl = document.getElementById('hp-cur');
  const tempEl = document.getElementById('hp-temp');
  let dmg = val;
  // 임시 HP 먼저 차감
  let temp = parseInt(tempEl.value)||0;
  if (temp > 0) {
    const absorbed = Math.min(temp, dmg);
    temp -= absorbed;
    dmg -= absorbed;
    tempEl.value = temp;
  }
  curEl.value = Math.max(0, (parseInt(curEl.value)||0) - dmg);
  updateHpGauge(); save(); closeModal();
}

function applyHpSet() {
  const val = parseInt(document.getElementById('hp-set-val').value)||0;
  const max = parseInt(document.getElementById('hp-max').value)||0;
  document.getElementById('hp-cur').value = Math.min(max, Math.max(0, val));
  updateHpGauge(); save(); closeModal();
}

function applyHpTemp() {
  const val = parseInt(document.getElementById('hp-temp-set').value)||0;
  document.getElementById('hp-temp').value = Math.max(0, val);
  updateHpGauge(); save(); closeModal();
}

function openShieldHpModal() {
  const cur = parseInt(document.getElementById('shield-hp-cur')?.value)||0;
  const max = parseInt(document.getElementById('shield-hp')?.value)||0;
  const hard = parseInt(document.getElementById('shield-hard')?.value)||0;
  const bt = Math.floor(max/2);
  const name = document.getElementById('shield-name')?.value||'방패';

  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'shield-hp';
  document.getElementById('modal-title').textContent = '🛡 ' + name + ' HP';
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
      <div style="font-size:12px;color:var(--text2);">방패 HP</div>
      <div style="font-size:28px;font-weight:700;color:var(--text);">${cur} <span style="color:var(--text2);font-size:16px;">/ ${max}</span></div>
      <div style="font-size:11px;color:var(--text2);margin-top:4px;">경도: ${hard} | 파손 기준: ${bt}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div style="border:1px solid var(--border);border-radius:6px;padding:12px;">
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;">🔧 수리 (회복)</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="shield-heal-val" min="0" value="0" onkeydown="if(event.key==='Enter')applyShieldHeal()" style="${inputStyle}">
          <button onclick="applyShieldHeal()" style="padding:8px 16px;background:var(--green);color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;font-weight:600;">확인</button>
        </div>
      </div>
      <div style="border:1px solid var(--border);border-radius:6px;padding:12px;">
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;">⚔️ 피해</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="shield-dmg-val" min="0" value="0" onkeydown="if(event.key==='Enter')applyShieldDamage()" style="${inputStyle}">
          <button onclick="applyShieldDamage()" style="padding:8px 16px;background:var(--red);color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:13px;font-weight:600;">확인</button>
        </div>
      </div>
      <div style="border:1px solid var(--border);border-radius:6px;padding:12px;">
        <div style="font-size:12px;color:var(--text2);margin-bottom:6px;">🔧 HP 직접 설정</div>
        <div style="display:flex;gap:6px;">
          <input type="number" id="shield-set-val" min="0" value="${cur}" onkeydown="if(event.key==='Enter')applyShieldSet()" style="${inputStyle}">
          <button onclick="applyShieldSet()" style="padding:8px 16px;background:var(--bg4);color:var(--text);border:1px solid var(--border2);border-radius:4px;cursor:pointer;font-size:13px;">확인</button>
        </div>
      </div>
    </div>
  </div>`;
}

function applyShieldHeal() {
  const val = parseInt(document.getElementById('shield-heal-val').value)||0;
  if (val <= 0) return;
  const curEl = document.getElementById('shield-hp-cur');
  const max = parseInt(document.getElementById('shield-hp')?.value)||0;
  curEl.value = Math.min(max, (parseInt(curEl.value)||0) + val);
  updateShieldGauge(); save(); closeModal();
}

function applyShieldDamage() {
  const val = parseInt(document.getElementById('shield-dmg-val').value)||0;
  if (val <= 0) return;
  const curEl = document.getElementById('shield-hp-cur');
  const hard = parseInt(document.getElementById('shield-hard')?.value)||0;
  const dmg = Math.max(0, val - hard); // 경도만큼 피해 감소
  curEl.value = Math.max(0, (parseInt(curEl.value)||0) - dmg);
  updateShieldGauge(); save(); closeModal();
}

function applyShieldSet() {
  const val = parseInt(document.getElementById('shield-set-val').value)||0;
  const max = parseInt(document.getElementById('shield-hp')?.value)||0;
  document.getElementById('shield-hp-cur').value = Math.min(max, Math.max(0, val));
  updateShieldGauge(); save(); closeModal();
}

let _lastCondName = null;

function toggleCondFromModal(name, dir) {
  const cdata = CONDITIONS_DATA.find(c => c.name === name);
  if (!cdata) return;
  if (cdata.auto) return; // 자동 관리 상태이상은 수동 변경 불가
  if (cdata.valued) {
    let cur = state.conditions[name] || 0;
    cur = dir > 0 ? Math.min(cur + 1, cdata.max || 99) : Math.max(cur - 1, 0);
    state.conditions[name] = cur;
  } else {
    state.conditions[name] = dir > 0 ? 1 : 0;
  }
  _lastCondName = name;
  buildConditions();
  recalcAll();
  save();
  renderConditionList();
  // PC: 디테일 패인 즉시 갱신
  if (window.innerWidth > 900) {
    const c = cdata;
    const curVal = state.conditions[c.name] || 0;
    const statusText = c.valued ? `현재 수치: ${curVal}` + (c.max ? ` / ${c.max}` : '') : (curVal ? '활성' : '비활성');
    const btnHtml = `<div style="display:flex;gap:6px;margin-top:12px;">
      <button onclick="event.stopPropagation();toggleCondFromModal('${c.name}',1)" style="flex:1;padding:8px;background:var(--red-bg);color:var(--red-light);border:1px solid var(--red);border-radius:4px;cursor:pointer;font-size:12px;">${c.valued ? '+1 증가' : '적용'}</button>
      <button onclick="event.stopPropagation();toggleCondFromModal('${c.name}',-1)" style="flex:1;padding:8px;background:var(--bg4);color:var(--text2);border:1px solid var(--border2);border-radius:4px;cursor:pointer;font-size:12px;">${c.valued ? '-1 감소' : '해제'}</button>
    </div>`;
    const detail = document.getElementById('modal-detail');
    if (detail) {
      detail.innerHTML = `<div class="modal-detail-title">${c.name}</div><div class="modal-detail-en">${c.en}</div>
        <div style="font-size:11px;color:var(--red-light);margin:8px 0;">${statusText}</div>
        <div class="modal-detail-desc">${c.desc}</div>${btnHtml}`;
    }
  }
}

// ═══════════════════════════════════════════════
//  CLASS FEATURES AUTO-APPLY
// ═══════════════════════════════════════════════

function applyClassFeatures() {
  const cls = state.selectedClass;
  if (!cls) return;
  const level = getLevel();
  console.log('[applyClassFeatures] class:', cls.id, 'sub:', state.selectedSubclass?.id, 'lv:', level);
  try {

  // Build combined prof table: class base + subclass overrides
  const profs = {};
  // 레거시 CLASS_PROF_TABLE 우선, 미등재(신규 FVTT 클래스)면 PF2eClass 수작업 진행표
  let cp = typeof CLASS_PROF_TABLE !== 'undefined' ? CLASS_PROF_TABLE[cls.id] : null;
  if (!cp && typeof PF2eClass !== 'undefined' && PF2eClass.classProfTable) cp = PF2eClass.classProfTable(cls.id);
  if (cp) { for (const [t, p] of Object.entries(cp)) profs[t] = {...p}; }

  if (state.selectedSubclass && state.selectedSubclass.id) {
    // 서브클래스 숙련(섀시) = 성장 데이터(subclass_progression, 클래스표와 동일 스키마). prof_changes는 폴백.
    const sp = (typeof PF2eClass !== 'undefined' && PF2eClass.subclassProfTable && PF2eClass.subclassProfTable(state.selectedSubclass.id))
      || state.selectedSubclass.prof_changes;
    if (sp) { for (const [t, p] of Object.entries(sp)) profs[t] = {...p}; } // REPLACE
  }

  // Apply proficiencies
  for (const [target, progression] of Object.entries(profs)) {
    let rank = 0;
    for (const [lv, val] of Object.entries(progression)) {
      if (parseInt(lv) <= level) rank = Math.max(rank, val);
    }
    const el = document.getElementById('prof-' + target);
    if (el) el.value = rank;
  }

  // ── 주문 전통이 서브클래스에서 정해지는 클래스(위치 후원자·소서러 혈통·오라클 신비) ──
  if (typeof syncSpellTraditionFromSubclass === 'function') syncSpellTraditionFromSubclass();

  // ── Auto-granted feats (class + subclass) ──
  // Save choices from auto feats before removing
  const savedAutoChoices = {};
  ['special','class','general','skill','ancestry','other'].forEach(cat => {
    if (!state.feats[cat]) state.feats[cat] = [];
    state.feats[cat].filter(f => f._auto && f.choice).forEach(f => {
      savedAutoChoices[featSlug(f) + '_' + (f._grantedBy||'')] = f.choice;
    });
    state.feats[cat] = state.feats[cat].filter(f => !f._auto);
  });
  // Gather all auto feats — 클래스 자동부여는 CLASS_FEATURE_NAMES(성장표 로스터, kind=feature) 주입이 담당(아래 713~).
  //   CLASS_AUTO_FEATS const 폐기(v0.158): 성장표 로스터가 단일소스. 서브클래스 부여분만 여기서 수집.
  const classFeats = [];
  const subFeats = getSubclassAutoFeats(state.selectedSubclass);
  const allAutoFeats = [...classFeats, ...subFeats];
  // Also add CLASS_FEATURE_NAMES as auto-display items in special category
  const featureNames = (typeof CLASS_FEATURE_NAMES !== 'undefined' ? CLASS_FEATURE_NAMES[cls.id] : null) || [];
  const subFeatureNames = (state.selectedSubclass && true)
    ? (state.selectedSubclass.features || []) : [];
  // 동일 항목 판정 = slug만(slug/id). 이름 매칭 폐지(번역 드리프트로 오매칭 방지).
  const _fslug = x => x.slug || x.id || null;
  const _featMatch = (a, b) => { const s = _fslug(a); return s != null && s === _fslug(b); };
  [...featureNames, ...subFeatureNames].forEach(f => {
    if (f.lv <= level && !allAutoFeats.some(a => _featMatch(a, f))) {
      allAutoFeats.push({lv: f.lv, slug: _fslug(f), name_ko: f.name_ko, name_en: f.name_en, category: 'special'});
    }
  });
  console.log('[applyClassFeatures] auto feats:', allAutoFeats.length, 'items for', cls.id, 'subFeats:', subFeats);
  allAutoFeats.forEach(f => {
    if (f.lv <= level) {
      const cat = f.category || 'special';
      if (!state.feats[cat]) state.feats[cat] = [];
      // slug로만 카탈로그 해소 → 현재 카탈로그 이름 표시(이름 드리프트 무해), dedup·저장은 slug 기준. 이름 lookup 폐지.
      const _fd = (f.slug && getFeat(f.slug)) || (f.id && getFeat(f.id));
      const slug = _fd?.id || f.slug || f.id || null;
      const featName = _fd ? (_fd.name_ko + (_fd.name_en ? ` (${_fd.name_en})` : ''))
                           : (f.name_ko + (f.name_en ? ` (${f.name_en})` : ''));
      const exists = slug ? state.feats[cat].some(e => featSlug(e) === slug)
                          : state.feats[cat].some(e => e.name === featName);
      if (!exists) {
        const autoFeat = {id: slug, name: featName, level: f.lv, _auto: true};
        if (f._subclass) autoFeat._subclass = true;
        const savedChoice = savedAutoChoices[(slug || featName) + '_'];
        if (savedChoice) autoFeat.choice = savedChoice;
        // 클래스 특성 인라인 선택(자연의 목소리 등) — 모달에서 고른 값을 auto 특성 choice로 주입(→choiceEffects 적용, checkFeatChoice 팝업 생략).
        else if (slug && state.classFeatureChoices && state.classFeatureChoices[slug]) autoFeat.choice = state.classFeatureChoices[slug];
        state.feats[cat].push(autoFeat);
      }
    }
  });
  if (typeof renderFeats === 'function') renderFeats();

  // ── Auto-feat choice trigger (e.g. Domain Initiate) ──
  if (typeof checkFeatChoice === 'function') {
    ['special','class','general','skill','ancestry','other'].forEach(cat => {
      (state.feats[cat]||[]).forEach((f, idx) => {
        if (f._auto && !f.choice) {
          const nameEn = typeof _extractEnName === 'function' ? _extractEnName(f.name) : '';
          const _def = nameEn && typeof _getFeatEffectsDef === 'function' ? _getFeatEffectsDef(nameEn) : null;
          if (_def && _def.choice) {
            setTimeout(() => checkFeatChoice(f.name, cat, idx), 0);
          }
        }
      });
    });
  }

  // ── Auto-granted spells (class + subclass) ──
  // Remove old auto spells (preserve null slots in cantrip)
  state.spells.cantrip = (state.spells.cantrip||[]).filter(s => s === null || !s?._auto);
  state.spells.focus = (state.spells.focus||[]).filter(s => !s?._auto);
  state.spells.known = (state.spells.known||[]).filter(s => !s?._auto);
  // Gather all auto spells
  const _classAutoSp = (typeof CLASS_AUTO_SPELLS!=='undefined' ? (CLASS_AUTO_SPELLS[cls.id]||[]) : []);
  const _subAutoSp = (state.selectedSubclass && getSubclassAutoSpells(state.selectedSubclass)) || [];
  const allAutoSpells = [..._classAutoSp, ..._subAutoSp];
  allAutoSpells.forEach(s => {
    if (s.lv <= level) {
      // id(slug) 우선 해소 → 현재 카탈로그 이름 표시, dedup은 slug 기준(이름 드리프트 무해).
      const _sp = _resolveSpellRef(s);   // 공용 정본(id→name_ko→name_en)
      const _id = _sp?.id || s.id || null;
      const spellName = _sp ? (_sp.name_ko || _sp.name_en) : s.name_ko;
      // 출처: 서브클래스 주문이면 서브클래스명, 아니면 클래스명
      const src = _subAutoSp.includes(s)
        ? (state.selectedSubclass?.name_ko || cls.name) : cls.name;
      const _dupe = (arr) => _id ? arr.some(sp => sp && spellSlug(sp) === _id) : arr.some(sp => sp?.name === spellName);
      if (s.type === 'cantrip') {
        if (!_dupe(state.spells.cantrip)) state.spells.cantrip.push({id: _id, name: spellName, rank:0, _auto: true, _source: src});
      } else if (s.type === 'focus') {
        if (!_dupe(state.spells.focus)) state.spells.focus.push({id: _id, name: spellName, _auto: true, _source: src});
      } else {
        if (!_dupe(state.spells.known)) state.spells.known.push({id: _id, name: spellName, rank: s.rank||1, _auto: true, _source: src});
      }
    }
  });
  // 챔피언 헌신 주문 — 선택한 헌신 주문(영혼의 방패/안수치료/공허의 손길)을 집중 주문으로 부여(auto → 재적용 안전).
  if (state.devotionSpell && _classHasInlineDeity(cls)) {
    const _dsp = _resolveSpellRef({ id: state.devotionSpell });
    const _dspId = _dsp?.id || state.devotionSpell;
    const _dspName = _dsp ? (_dsp.name_ko || _dsp.name_en) : state.devotionSpell;
    if (!state.spells.focus.some(sp => sp && spellSlug(sp) === _dspId)) {
      state.spells.focus.push({ id: _dspId, name: _dspName, _auto: true, _source: cls.name });
    }
  }
  console.log('[applyClassFeatures] auto spells added — focus:', state.spells.focus.length, 'known:', state.spells.known.length, 'cantrip:', state.spells.cantrip.length, 'allAutoSpells:', allAutoSpells);
  // growth 주문 동기화 (auto 주문 재설정 후 growth 주문 병합)
  if (typeof syncGrowthSpellsToState === 'function') syncGrowthSpellsToState();
  if (typeof syncFamiliarSpellsToState === 'function') syncFamiliarSpellsToState();
  if (typeof renderSpells === 'function') renderSpells();

  // Update UI badges
  if (typeof initWeaponProfBadges === 'function') initWeaponProfBadges();
  if (typeof initArmorProfBadges === 'function') initArmorProfBadges();
  if (typeof syncAllTeml === 'function') syncAllTeml();
  recalcAll();
  } catch(e) { console.error('[applyClassFeatures] ERROR:', e); }
}

// ═══════════════════════════════════════════════
//  CLASS-SPECIFIC BUILD CHOICES (Deity, Font, etc.)
// ═══════════════════════════════════════════════

// 신격 조회 = FVTT 신격 카탈로그(478) 단일 소스
function _allDeities() {
  return (typeof PF2eDeity !== 'undefined' && PF2eDeity.ready && PF2eDeity.ready()) ? PF2eDeity.deityList() : [];
}
function _getDeity(id) {
  return (typeof PF2eDeity !== 'undefined' && PF2eDeity.ready && PF2eDeity.ready()) ? (PF2eDeity.getDeityLegacy(id) || null) : null;
}
// 클래스 모달에서 신격을 인라인 선택하는가 = deity_skill(클레릭) 또는 성장표에 deity-* 선택 특성(챔피언 deity-champion) 보유.
//   true면 성장플랜 신격 슬롯을 숨긴다(모달 인라인과 중복 방지).
function _classHasInlineDeity(cls) {
  if (!cls) return false;
  if (cls.deity_skill) return true;
  const roster = (typeof CLASS_FEATURE_NAMES !== 'undefined' ? (CLASS_FEATURE_NAMES[cls.id] || []) : []);
  return roster.some(f => /^deity-/.test(String(f.slug || f.id || '')));
}

// ── 빌드에 "신격을 사용하는 효과"가 있는가 (대원칙0: 효과 데이터 파생) ──
//   신격 선택 UI를 상시 노출하지 않고, 신격 의존 효과가 빌드에 생겼을 때만 파생시키기 위한 판정.
//   데이터 마커(effects_db, 신규 스키마 없이 기존 것 재사용):
//     ① grant_focus_spell target = $domain_initial|$domain_advanced (영역 집중주문 = 신격 영역 의존)
//     ② choice.id = cho-domain-initiate|cho-advanced-domain (영역 선택 = 신격 영역 의존)
//     ③ grant_feat target ∈ 신격 부여 노드(부여 체인 재귀) — dedication이 deity-*를, 교리가 domain-initiate를 부여
const _DEITY_GRANT_TARGETS = new Set(['deity-cleric', 'deity-champion', 'domain-initiate', 'advanced-domain']);
function _slugUsesDeity(slug, _seen) {
  if (!slug || typeof _getFeatEffectsDef !== 'function') return false;
  _seen = _seen || new Set();
  if (_seen.has(slug)) return false;
  _seen.add(slug);
  const def = _getFeatEffectsDef(slug);
  if (!def) return false;
  if (def.choice && (def.choice.id === 'cho-domain-initiate' || def.choice.id === 'cho-advanced-domain')) return true;
  for (const r of (def.rows || [])) {
    if (r.type === 'grant_focus_spell' && (r.target === '$domain_initial' || r.target === '$domain_advanced')) return true;
    if (r.type === 'grant_feat' && (_DEITY_GRANT_TARGETS.has(r.target) || _slugUsesDeity(r.target, _seen))) return true;
  }
  return false;
}
function _buildUsesDeity() {
  // 보유 재주 전체(모든 카테고리)
  const feats = state.feats || {};
  for (const cat of Object.keys(feats)) {
    for (const f of (feats[cat] || [])) {
      const sl = (typeof featSlug === 'function') ? featSlug(f) : (f && (f.slug || f.id));
      if (_slugUsesDeity(sl)) return true;
    }
  }
  // 클래스 특성
  const cls = state.selectedClass;
  if (cls && typeof CLASS_FEATURE_NAMES !== 'undefined') {
    for (const f of (CLASS_FEATURE_NAMES[cls.id] || [])) {
      if (_slugUsesDeity(f.slug || f.id)) return true;
    }
  }
  // 서브클래스 특성
  const sub = state.selectedSubclass;
  if (sub && Array.isArray(sub.features)) {
    for (const f of sub.features) { if (_slugUsesDeity(f.slug || f.id || f.name_en)) return true; }
  }
  return false;
}

// 슬러그→무기 정본명 표시 = @link 단일 경로(원칙#1: 별도 getWeapon().name_ko 해소 금지).
//   link=true → 인터랙티브 @link 스팬(툴팁), false → 평문(리스트/폼컨트롤용, 동일 리졸버 get('equipment')).
// 자연공격 등 player equipment에 없는 슬러그: @link 대신 한글 평문(깨진 링크 방지).
const _NATURAL_WEAPON_KO = { jaws: '턱', claw: '발톱', fist: '주먹', nails: '손톱', fangs: '송곳니', horn: '뿔', tail: '꼬리', 'alchemical-bomb': '연금술 폭탄', 'shuriken-drone': '수리검 드론' };
function weaponRefHtml(slug, link) {
  if (!slug) return '';
  if (typeof PF2eData === 'undefined') return slug;
  const w = PF2eData.get('equipment', slug);
  if (w) {  // 실제 아이템 → @link(정본명) 또는 평문(동일 리졸버)
    return (link && PF2eData.enrichDesc) ? PF2eData.enrichDesc('@link[equipment.' + slug + ']') : (w.name_ko || w.name || slug);
  }
  return _NATURAL_WEAPON_KO[slug] || slug;  // 아이템 없음 → 한글 폴백(깨진 @link 금지)
}

function openDeityPicker() {
  const _deities = _allDeities();
  if (!_deities.length) return;
  // 검색 활성화(478개 — 이름으로 찾기)
  const items = _deities.map(d =>
    `<div class="opt-row" data-id="${d.id}" data-s="${((d.name_ko||'')+' '+(d.name_en||'')+' '+(d.domains_ko||[]).join(' ')).toLowerCase()}" onclick="previewDeity('${d.id}',this)" style="padding:8px 12px;cursor:pointer;border-bottom:1px solid var(--border);">
      ${typeof iconImg==='function'&&iconImg('deity',d)?`<div class="opt-row-icon" style="background:none;">${iconImg('deity',d)}</div>`:''}
      <span class="opt-row-name" style="flex:1;">${d.name_ko} <span style="color:var(--text2);font-size:11px;">${d.name_en}</span></span>
      <span style="font-size:10px;color:var(--text2);">${weaponRefHtml(d.weapon)} / ${(d.sanctification||[]).map(s=>s==='holy'?'신성':'불경').join('·')}</span>
    </div>`).join('');
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-title').textContent = `신격 선택 (${_deities.length})`;
  const fbar = document.getElementById('modal-filterbar'); if(fbar) fbar.innerHTML='';
  const searchEl = document.getElementById('modal-search');
  if(searchEl){ searchEl.style.display=''; searchEl.value=''; searchEl.placeholder='신격 이름·영역으로 검색'; searchEl.oninput=function(){ _filterDeityRows(this.value); }; }
  document.getElementById('modal-options').innerHTML = items;
  document.getElementById('modal-detail').innerHTML = '<div class="modal-detail-empty">신격을 선택하면 상세 정보가 표시됩니다.</div>';
  const footer = document.querySelector('#modal-overlay .modal-footer');
  if(footer) footer.innerHTML = '<button class="btn btn-cancel" onclick="closeModal()">닫기</button>';
  modalType = 'deity-pick';
  _pendingDeityId = null;
  // 이미 고른 신격이 있으면 그 행을 하이라이트 + 미리보기(클래스·배경·타 선택 피커와 동일). 데스크톱은 상세, 모바일은 아코디언.
  if (state.deity) {
    const row = document.querySelector(`#modal-options .opt-row[data-id="${state.deity}"]`);
    if (row) { previewDeity(state.deity, row); row.scrollIntoView({ block: 'center' }); }
  }
}

var _pendingDeityId = null;

function _filterDeityRows(q) {
  q = (q||'').trim().toLowerCase();
  document.querySelectorAll('#modal-options .opt-row').forEach(r => {
    r.style.display = (!q || (r.getAttribute('data-s')||'').includes(q)) ? '' : 'none';
  });
}

function previewDeity(id, row) {
  const d = _getDeity(id);
  if(!d) return;
  _pendingDeityId = id;

  // 행 선택 표시
  document.querySelectorAll('.opt-row').forEach(r=>r.classList.remove('selected'));
  if(row) row.classList.add('selected');

  const sanctLabel = (d.sanctification||[]).length ? d.sanctification.map(s=>s==='holy'?'신성(Holy)':'불경(Unholy)').join(' / ') : '없음';
  const skillMap = {society:'사회',deception:'기만',athletics:'운동',acrobatics:'곡예',survival:'생존',
    intimidation:'위협',medicine:'의학',arcana:'주문학',stealth:'은신',crafting:'제작',
    nature:'자연학',occultism:'오컬티즘',religion:'종교학',diplomacy:'외교',performance:'공연',thievery:'도둑질',lore:'지식'};
  const skillName = d.skill_ko || skillMap[d.skill] || d.skill || '';
  const domainsStr = (d.domains_ko && d.domains_ko.length) ? d.domains_ko.join(', ') : (d.domains||[]).join(', ');
  const fontStr = (d.font && d.font.length) ? d.font.map(f=>f==='heal'?'치유':f==='harm'?'해악':f).join(' / ') : '';
  const titleStr = d.title ? `<div style="font-size:12px;color:var(--accent);font-style:italic;margin-top:2px;">${d.title}</div>` : '';
  const descStr = d.desc ? `<div style="font-size:12px;color:var(--text2);line-height:1.7;margin-top:8px;padding:8px 10px;background:var(--bg3);border-radius:4px;">${d.desc}</div>` : '';

  const detailHtml = `
    <div class="modal-detail-title">${d.name_ko}</div>
    <div class="modal-detail-en">${d.name_en}</div>
    ${titleStr}
    <div style="margin:12px 0;display:flex;flex-direction:column;gap:6px;font-size:13px;line-height:1.7;">
      <div><b>선호 무기:</b> ${d.weapon ? weaponRefHtml(d.weapon, true) : '없음'}</div>
      <div><b>신성화:</b> ${sanctLabel}</div>
      <div><b>신격 기술:</b> ${skillName}</div>
      <div><b>영역:</b> ${domainsStr||'—'}</div>
      ${fontStr?`<div><b>신성 원천:</b> ${fontStr}</div>`:''}
    </div>
    ${descStr}
    <button onclick="confirmDeity()" style="width:100%;margin-top:12px;padding:10px;background:var(--accent);color:#fff;border:none;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;">선택 확정</button>`;

  // 모바일: 아코디언
  if (window.innerWidth <= 900) {
    document.querySelectorAll('.opt-row-detail.open').forEach(d=>d.classList.remove('open'));
    document.querySelectorAll('.opt-row.expanded').forEach(r=>r.classList.remove('expanded'));
    if(row) {
      row.classList.add('expanded');
      let detailDiv = row.nextElementSibling;
      if(!detailDiv || !detailDiv.classList.contains('opt-row-detail')) {
        detailDiv = document.createElement('div'); detailDiv.className='opt-row-detail'; row.after(detailDiv);
      }
      detailDiv.innerHTML = detailHtml;
      detailDiv.classList.add('open');
    }
  } else {
    document.getElementById('modal-detail').innerHTML = detailHtml;
  }
}

function confirmDeity() {
  if(!_pendingDeityId) return;
  selectDeity(_pendingDeityId);
}

function selectDeity(id) {
  const d = _getDeity(id);
  if(!d) return;
  state.deity = id;
  // 신격 기술/선호 무기 숙련·성별화 자동 부여 여부 = 클래스 데이터 플래그 deity_skill (하드코딩 'cleric' 대신).
  // 일반 숭배자(타 클래스)는 신격을 '기록'만 — 기계 효과 없음(PF2e 정본). 챔피언 등은 클래스 특성에서 별도 처리.
  const deityTrains = !!(state.selectedClass && state.selectedClass.deity_skill);
  if(deityTrains) {
    // 신격 기술·선호무기 숙련은 rebuildCoreEffects(출처기반, _deityGrantedSkills/_deityGrantedProfs)가
    //   재파생 — 명령형 부여 제거(v0.134). 신격 변경/해제 시 recalcAll이 이전 부여를 자동 정리.
    const sanct = d.sanctification || [];
    if(state.sanctification && !sanct.includes(state.sanctification)) state.sanctification = null;
    if(sanct.length === 1) state.sanctification = sanct[0];
  }
  _pendingDeityId = null;
  closeModal();
  applyClassFeatures();
  renderGrowthPlan();
  recalcAll();
  save();
}

function clearDeity() {
  state.deity = null;
  state.sanctification = null;
  state._deityWeapon = null;
  // 신성 원천은 유지(신격과 불일치면 리졸버가 「선행조건 불일치」로 표시·효과 보류 — B안).
  if (typeof applyClassFeatures === 'function') applyClassFeatures();   // selectDeity와 대칭 — 신격 부여(기술·주문·무기) 완전 재파생/정리
  recalcAll();   // 출처기반 재파생 — rebuildCoreEffects가 신격 부여 기술/무기숙련을 정리(v0.134).
  renderGrowthPlan();
  save();
}

function openSanctPicker() {
  if (!state.deity) return;
  const d = _getDeity(state.deity); if (!d) return;
  const opts = d.sanctification || [];
  const META = {
    holy: { name: '신성', nameEn: 'Holy', desc: '<strong>신성(holy)</strong> 특성을 얻습니다 — 선한 힘에 헌신합니다. 신성 특성이 붙은 재주·주문·아이템을 사용할 수 있고, 불경(unholy)한 대상에게 특히 효과적입니다.' },
    unholy: { name: '불경', nameEn: 'Unholy', desc: '<strong>불경(unholy)</strong> 특성을 얻습니다 — 악한 힘에 헌신합니다. 불경 특성이 붙은 재주·주문·아이템을 사용할 수 있고, 신성(holy)한 대상에게 특히 효과적입니다.' },
  };
  _openChoicePicker({
    title: '성별화 선택', modalType: 'sanct-pick', source: 'PC1',
    hint: '신격이 허용하는 성별화를 선택하면 설명이 표시됩니다.',
    options: opts.map(s => ({ id: s, name: (META[s] || {}).name || s, nameEn: (META[s] || {}).nameEn || '', desc: (META[s] || {}).desc || '' })),
    current: state.sanctification,
    onSelect: (v) => { state.sanctification = v; closeModal(); renderGrowthPlan(); save(); },
  });
}
function clearSanctification() { state.sanctification = null; renderGrowthPlan(); save(); }

// 클래스의 서브클래스 유형 라벨(교리·비전 학파·혈통·본능·교단·수법·뮤즈·사냥 방식·원인·후원자·신비·스타일·방법론·연구 분야).
//   SUBCLASS_DB.subclass_type 단일소스. 서브클래스 없는 클래스(파이터·몽크)는 null.
function _classSubclassLabel(cls) {
  if (!cls || typeof SUBCLASS_DB === 'undefined') return null;
  const s = SUBCLASS_DB.find(x => x.class_id === cls.id);
  return s ? (s.subclass_type || '서브클래스') : null;
}

// 서브클래스(정체성) 독립 피커 — 성장플랜 정체성 슬롯에서 사용(클래스 모달 밖). 전 클래스 공용(라벨=subclass_type).
//   구 명칭 openDoctrinePicker 유지(클레릭 교리 필드 호환). 클레릭 교리·위저드 학파·주술사 혈통… 동일 경로.
function openDoctrinePicker() {
  const cls = state.selectedClass;
  const cid = cls && cls.id;
  const subs = (typeof SUBCLASS_DB !== 'undefined' && cid) ? SUBCLASS_DB.filter(s => s.class_id === cid) : [];
  if (!subs.length) return;
  const label = (subs[0] && subs[0].subclass_type) || '서브클래스';
  _openChoicePicker({
    title: `${label} 선택`, modalType: 'doctrine-pick', source: null,
    hint: '선택하면 혜택 설명이 표시됩니다.',
    options: subs.map(s => ({ id: s.id, name: s.name_ko, nameEn: s.name_en || '', desc: s.desc || '' })),
    current: state.selectedSubclass && state.selectedSubclass.id,
    onSelect: (id) => pickDoctrine(id),
  });
}
function pickDoctrine(id) {
  const sub = (typeof SUBCLASS_DB !== 'undefined') ? SUBCLASS_DB.find(s => s.id === id) : null;
  if (!sub) return;
  state.selectedSubclass = sub;
  closeModal();
  if (typeof applyClassFeatures === 'function') applyClassFeatures();
  renderGrowthPlan();
  if (typeof save === 'function') save();
}
function clearDoctrine() {
  if (typeof resetFromSubclass === 'function') resetFromSubclass();
  else { state.selectedSubclass = null; renderGrowthPlan(); }
}

// 신성 원천(치유/해악) 정본 설명 — divine-font 클래스특성 desc에서 해당 원천 문단만 추출(손번역 금지).
function _divineFontDesc(heal) {
  const cf = (typeof CLASS_FEATURE_NAMES !== 'undefined' && CLASS_FEATURE_NAMES.cleric)
    ? CLASS_FEATURE_NAMES.cleric.find(f => (f.id || f.slug) === 'divine-font') : null;
  const full = (cf && cf.desc) || '';
  const want = heal ? '치유' : '해악';
  if (full) {
    const blocks = full.match(/<p>[\s\S]*?<\/p>/gi) || [full];
    const hit = blocks.find(b => b.indexOf('<em>' + want + '</em> 주문만') !== -1)
             || blocks.find(b => b.indexOf('추가로 얻') !== -1 && b.indexOf(want) !== -1);
    if (hit) return hit;
  }
  // 데이터 없을 때 정본 요지 폴백(4/5/6 슬롯)
  return `<p>매일 클레릭 주문 슬롯 중 가장 높은 랭크의 주문 슬롯을 4개 추가로 얻습니다. 이 슬롯에는 <em>${want}</em> 주문만 준비할 수 있습니다. 5레벨에 5개, 15레벨에 6개로 늘어납니다.</p>`;
}

function openDivineFontPicker() {
  _openChoicePicker({
    title: '신성 원천 선택', modalType: 'font-pick', source: 'PC1',
    hint: '원천을 선택하면 설명이 표시됩니다.',
    options: [
      { id: 'heal', name: '치유의 샘', nameEn: 'Healing Font', desc: _divineFontDesc(true) },
      { id: 'harm', name: '해악의 샘', nameEn: 'Harmful Font', desc: _divineFontDesc(false) },
    ],
    current: state.divineFont,
    onSelect: (v) => {
      state.divineFont = v; state.divineFontUsed = 0; closeModal();
      if (typeof applyClassFeatures === 'function') applyClassFeatures();
      renderGrowthPlan();
      if (typeof renderSpells === 'function') renderSpells();
      save();
    },
  });
}

function clearDivineFont() { state.divineFont = null; state.divineFontUsed = 0; renderGrowthPlan(); renderSpells(); save(); }

// ── 드롭다운 대신 쓰는 칩 ── 누르면 그 자리에 메뉴가 열리고, 고르면 원래 onchange 코드가 그대로 돈다.
//   쓰는 법: _chipSel(`<select …>…</select>`) — select 의 id·class·data-*·값은 숨은 input 이 그대로 이어받는다
//   (그래서 document.getElementById(id).value 로 읽던 곳, this.value 를 쓰던 onchange 가 그대로 동작한다).
function _chipSel(selectHtml, o) {
  o = o || {};
  const t = document.createElement('template'); t.innerHTML = String(selectHtml).trim();
  const sel = t.content.querySelector('select'); if (!sel) return selectHtml;
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const opts = [...sel.options].map(op => ({ v: op.value, l: op.textContent.trim(), d: op.disabled }));
  const cur = sel.options[sel.selectedIndex] || null;
  const curV = cur ? cur.value : '', curL = cur ? cur.textContent.trim() : '';
  let keep = '';
  for (const at of sel.attributes) if (at.name === 'id' || at.name === 'class' || at.name.indexOf('data-') === 0) keep += ` ${at.name}="${esc(at.value)}"`;
  const cls = ['chip-sel'];
  if (/\bactive\b/.test(sel.className)) cls.push('active');
  if (!curV) cls.push('chip-sel-empty');
  if (o.block || /width:\s*100%/.test(sel.getAttribute('style') || '')) cls.push('chip-sel-block');
  if (o.cls) cls.push(o.cls);
  const face = o.icon ? `<span class="chip-sel-label">${o.icon}</span>` : `<span class="chip-sel-label">${esc(curL) || '—'}</span><span class="chip-sel-caret">▾</span>`;
  return `<span class="chip-sel-wrap${cls.includes('chip-sel-block') ? ' chip-sel-block' : ''}"><input type="hidden"${keep} value="${esc(curV)}"><button type="button" class="${cls.join(' ')}"${sel.disabled ? ' disabled' : ''} onclick="event.stopPropagation();_openChipMenu(this)" data-opts="${esc(JSON.stringify(opts))}" data-onpick="${esc(sel.getAttribute('onchange') || '')}"${o.icon ? ' data-icon="1"' : ''}>${face}</button></span>`;
}
function _closeChipMenu() {
  const m = document.getElementById('chip-menu'); if (m) m.remove();
  document.removeEventListener('mousedown', _chipMenuOutside, true);
  document.removeEventListener('touchstart', _chipMenuOutside, true);
  window.removeEventListener('resize', _closeChipMenu);
}
function _chipMenuOutside(ev) { const m = document.getElementById('chip-menu'); if (m && !m.contains(ev.target)) _closeChipMenu(); }
function _openChipMenu(btn) {
  const was = document.getElementById('chip-menu'); const same = was && was._btn === btn;
  _closeChipMenu(); if (same) return;
  let opts = []; try { opts = JSON.parse(btn.getAttribute('data-opts') || '[]'); } catch (e) { opts = []; }
  const input = btn.parentNode.querySelector('input[type=hidden]'); if (!input) return;
  const esc = x => String(x == null ? '' : x).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const m = document.createElement('div'); m.id = 'chip-menu'; m.className = 'chip-menu'; m._btn = btn;
  m.innerHTML = opts.map((x, i) => `<div class="chip-menu-item${x.v === input.value ? ' cur' : ''}${x.d ? ' dis' : ''}" data-i="${i}">${esc(x.l) || '—'}</div>`).join('');
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect();
  m.style.minWidth = Math.max(120, r.width) + 'px';
  const w = m.offsetWidth, h = m.offsetHeight;
  let left = Math.min(r.left, window.innerWidth - w - 8); if (left < 8) left = 8;
  let top = r.bottom + 4; if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
  m.style.left = left + 'px'; m.style.top = top + 'px';
  const curEl = m.querySelector('.cur'); if (curEl && curEl.scrollIntoView) curEl.scrollIntoView({ block: 'nearest' });
  m.addEventListener('click', ev => {
    const it = ev.target.closest('.chip-menu-item'); if (!it || it.classList.contains('dis')) return;
    ev.stopPropagation();
    const x = opts[+it.getAttribute('data-i')]; _closeChipMenu();
    input.value = x.v;
    if (!btn.getAttribute('data-icon')) { const lab = btn.querySelector('.chip-sel-label'); if (lab) lab.textContent = x.l || '—'; btn.classList.toggle('chip-sel-empty', !x.v); }
    const code = btn.getAttribute('data-onpick');
    if (code) { try { new Function('event', code).call(input, ev); } catch (e) { console.error('chip onpick', e); } }
  });
  setTimeout(() => { document.addEventListener('mousedown', _chipMenuOutside, true); document.addEventListener('touchstart', _chipMenuOutside, true); window.addEventListener('resize', _closeChipMenu); }, 0);
}

// ── 공용 선택 피커(성별화·교리·신성원천 등 소수 옵션 + 설명) ──
//   데스크톱=우측 상세 패널 / 모바일=인라인 아코디언(신성원천 기존 패턴 일반화). 이모지 없음. Pathbuilder 팝업 미러.
var _choiceCfg = null;
function _openChoicePicker(cfg) {
  _choiceCfg = cfg;
  // ⚠ 화면에 .modal-footer/.btn-confirm 이 여럿이다(지식 창이 먼저 나온다) — 반드시 #modal-overlay 안에서 찾는다.
  const ov = document.getElementById('modal-overlay');
  ov.classList.remove('hidden');
  document.getElementById('modal-title').textContent = cfg.title;
  const val = x => (typeof x === 'function' ? x() : x);
  cfg.options.forEach(o => { o.nameEn = val(o.nameEn) || ''; });
  cfg.search = cfg.search != null ? cfg.search : cfg.options.length > 10;   // 긴 목록은 검색 칸을 연다
  const searchEl = document.getElementById('modal-search'); if (searchEl) { searchEl.style.display = cfg.search ? '' : 'none'; searchEl.value = ''; }
  const fbar = document.getElementById('modal-filterbar'); if (fbar) fbar.innerHTML = '';
  const confirmBtn = ov.querySelector('#modal-overlay .btn-confirm'); if (confirmBtn) confirmBtn.style.display = 'none';
  modalType = cfg.modalType || 'choice-pick';
  const rows = cfg.options.map((o, i) => {
    const sel = cfg.current === o.id;
    return `<div class="opt-row choice-row${sel ? ' selected' : ''}" data-i="${i}" onclick="${cfg.direct ? `_confirmChoice(${i})` : `_previewChoice(${i}, this)`}">
      <span class="opt-row-name">${o.name}${o.nameEn ? ` <span class="choice-en">${o.nameEn}</span>` : ''}</span>
      ${o.tag ? `<span class="choice-tag">${o.tag}</span>` : ''}
      ${sel ? '<span class="choice-cur">현재</span>' : ''}
    </div>`;
  }).join('');
  document.getElementById('modal-options').innerHTML = rows;
  const detail = document.getElementById('modal-detail');
  if (detail) detail.innerHTML = `<div class="modal-detail-empty">${cfg.hint || '항목을 선택하면 설명이 표시됩니다.'}</div>`;
  const listEl = ov.querySelector('#modal-overlay .modal-list'); if (listEl) listEl.style.display = '';
  const footer = ov.querySelector('#modal-overlay .modal-footer'); if (footer) footer.innerHTML = '<button class="btn btn-cancel" onclick="closeModal()">닫기</button>';
  // 데스크톱: 현재 선택 항목이 있으면 미리 설명 표시
  if (window.innerWidth > 900) {
    const idx = cfg.options.findIndex(o => o.id === cfg.current);
    if (idx >= 0) { const row = document.querySelector(`#modal-options .choice-row[data-i="${idx}"]`); if (!cfg.direct) _previewChoice(idx, row); if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' }); }
  }
}
// 고르는 창의 검색: 이름(한글·영어)에 글자가 든 줄만 남긴다.
function _filterChoiceRows() {
  const cfg = _choiceCfg; if (!cfg) return;
  const q = ((document.getElementById('modal-search') || {}).value || '').trim().toLowerCase();
  document.querySelectorAll('#modal-options .choice-row').forEach(row => {
    const o = cfg.options[+row.getAttribute('data-i')];
    const hit = !q || (String(o.name) + ' ' + String(o.nameEn || '')).toLowerCase().indexOf(q) !== -1;
    row.style.display = hit ? '' : 'none';
    const det = row.nextElementSibling; if (det && det.classList.contains('opt-row-detail') && !hit) det.classList.remove('open');
  });
}
function _previewChoice(i, row) {
  const cfg = _choiceCfg; if (!cfg) return;
  const o = cfg.options[i]; if (!o) return;
  const src = cfg.source ? `<div class="choice-src">${cfg.source}</div>` : '';
  if (typeof o.desc === 'function') { try { o.desc = o.desc() || ''; } catch (e) { o.desc = ''; } }
  const detailHtml = `
    <div class="modal-detail-title">${o.name}</div>
    ${o.nameEn ? `<div class="modal-detail-en">${o.nameEn}</div>` : ''}
    <div style="margin:12px 0;font-size:13px;line-height:1.75;">${o.desc || ''}</div>${src}
    <button onclick="_confirmChoice(${i})" style="width:100%;margin-top:12px;padding:10px;background:var(--accent);color:#fff;border:none;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;">선택 확정</button>`;
  if (window.innerWidth <= 900) {
    document.querySelectorAll('#modal-options .opt-row-detail.open').forEach(d => d.classList.remove('open'));
    document.querySelectorAll('#modal-options .opt-row.expanded').forEach(r => r.classList.remove('expanded'));
    if (row) {
      row.classList.add('expanded');
      let det = row.nextElementSibling;
      if (!det || !det.classList.contains('opt-row-detail')) { det = document.createElement('div'); det.className = 'opt-row-detail'; row.after(det); }
      det.innerHTML = detailHtml; det.classList.add('open');
    }
  } else {
    document.querySelectorAll('#modal-options .choice-row').forEach(r => r.classList.remove('selected'));
    if (row) row.classList.add('selected');
    const detail = document.getElementById('modal-detail'); if (detail) detail.innerHTML = detailHtml;
  }
}
function _confirmChoice(i) {
  const cfg = _choiceCfg; if (!cfg) return;
  const o = cfg.options[i]; if (!o) return;
  if (typeof cfg.onSelect === 'function') cfg.onSelect(o.id);
}

function toggleDivineFontSlot(idx) {
  const total = getDivineFontSlots();
  const used = state.divineFontUsed || 0;
  const remaining = total - used;
  let newUsed;
  if (idx < remaining) { newUsed = total - idx; }       // click bright: use down to here
  else { newUsed = total - idx - 1; }                    // click dim: restore up to here
  state.divineFontUsed = Math.max(0, Math.min(newUsed, total));
  renderSpells();
  save();
}

function getDivineFontSlots() {
  if(!state.divineFont || !state.selectedClass || !state.selectedClass.deity_skill) return 0;
  if(state._invalidChoices && state._invalidChoices.divineFont) return 0;   // 신격과 불일치 → 효과 보류(B안)
  const lv = getLevel();
  // 신성한 샘(Divine Font) 리마스터(Player Core) 정본: 최고 랭크 치유/해악 슬롯 4개 → 5개(5레벨) → 6개(15레벨).
  //   ⚠ "1 + 매력 수정치"는 구판(CRB) 규칙 — 리마스터는 고정 슬롯 수로 변경됨. (신격 데이터 _desc_en 원문 확인)
  return lv >= 15 ? 6 : lv >= 5 ? 5 : 4;
}

function onLevelChange() {
  applyClassFeatures();
  if (typeof syncGrowthSpellsToState === 'function') syncGrowthSpellsToState();
  if (typeof syncFamiliarSpellsToState === 'function') syncFamiliarSpellsToState();
  renderGrowthPlan();
  updateSpellSlotsForClass();
  // 클래스 모달이 열려 있으면 레벨별 특성 갱신
  if (modalType === 'class' && document.getElementById('class-level-ui')) {
    _refreshClassFeaturesPreview();
  }
  save();
}

// ═══════════════════════════════════════════════
//  GROWTH PLAN — Level-by-Level Progression
// ═══════════════════════════════════════════════

// GROWTH_TABLE = 클래스 미선택 시 기본 성장표(파이터 패턴). 클래스 선택 시엔 getGrowthTable가
// 그 클래스의 실제 획득 레벨(classToLegacy.growth = FVTT system.*FeatLevels)에서 파생한다.
const GROWTH_TABLE = {
  1:  { boosts:4, ancestry:true, heritage:true, background:true, classSel:true, ancestryFeat:true, classFeat:true },
  2:  { classFeat:true, skillFeat:true },
  3:  { generalFeat:true, skillIncrease:true },
  4:  { classFeat:true, skillFeat:true },
  5:  { boosts:4, ancestryFeat:true, skillIncrease:true },
  6:  { classFeat:true, skillFeat:true },
  7:  { generalFeat:true, skillIncrease:true },
  8:  { classFeat:true, skillFeat:true },
  9:  { ancestryFeat:true, skillIncrease:true },
  10: { boosts:4, classFeat:true, skillFeat:true },
  11: { generalFeat:true, skillIncrease:true },
  12: { classFeat:true, skillFeat:true },
  13: { ancestryFeat:true, skillIncrease:true },
  14: { classFeat:true, skillFeat:true },
  15: { boosts:4, generalFeat:true, skillIncrease:true },
  16: { classFeat:true, skillFeat:true },
  17: { ancestryFeat:true, skillIncrease:true },
  18: { classFeat:true, skillFeat:true },
  19: { generalFeat:true, skillIncrease:true },
  20: { boosts:4, classFeat:true, skillFeat:true },
};

// 능력치 증강 레벨 = 전 클래스 공통 규칙(1/5/10/15/20). 레벨1 코어선택도 클래스 무관.
const _BOOST_LEVELS = [1, 5, 10, 15, 20];
// 선택 클래스의 실제 획득 레벨에서 성장표 파생. 데이터 없으면 기본 GROWTH_TABLE 폴백.
function getGrowthTable(cls) {
  const g = cls && cls.growth;
  if (!g || !Array.isArray(g.classFeat) || !g.classFeat.length) return GROWTH_TABLE;
  const has = (arr, lv) => Array.isArray(arr) && arr.indexOf(lv) !== -1;
  const table = {};
  for (let lv = 1; lv <= 20; lv++) {
    const e = {};
    if (_BOOST_LEVELS.indexOf(lv) !== -1) e.boosts = 4;
    if (lv === 1) { e.ancestry = true; e.heritage = true; e.background = true; e.classSel = true; }
    if (has(g.classFeat, lv))     e.classFeat = true;
    if (has(g.skillFeat, lv))     e.skillFeat = true;
    if (has(g.generalFeat, lv))   e.generalFeat = true;
    if (has(g.ancestryFeat, lv))  e.ancestryFeat = true;
    if (has(g.skillIncrease, lv)) e.skillIncrease = true;
    table[lv] = e;
  }
  return table;
}

// ── 성장 플랜 클래스 특성 = 출처(source) 기반 부여 트리 ──
//   각 클래스/서브클래스 특성을 개별 박스로 렌더하고, 그 특성이 '부여'하는 재주·주문을 박스 안에 중첩.
//   귀속은 출처 마커로만(원칙#3): 부여재주 _grantedBy(slug)/_subclass, 부여주문 _sourceFeat(slug)/_source.
//   이름·값 매칭 금지 — 동명/동값 다중출처 오귀속 방지.
function _growthGrantMap() {
  const cls = state.selectedClass;
  const out = { childrenOf: {}, orphanFeats: [], primary: new Set() };
  if (!cls || typeof CLASS_FEATURE_NAMES === 'undefined') return out;
  const curLevel = getLevel();
  const roster = CLASS_FEATURE_NAMES[cls.id] || [];
  const sub = state.selectedSubclass;
  const subIsThis = !!(sub && sub.class_id === cls.id);
  const psl = f => featSlug(f.slug || f.id || f.name_en || f.name_ko);
  roster.forEach(f => { if (f.lv <= curLevel) out.primary.add(psl(f)); });
  if (subIsThis) (sub.features || []).forEach(f => { if (f.lv <= curLevel) out.primary.add(psl(f)); });
  // 서브클래스 부여(_subclass)의 귀속 = PF2e 규칙상 '레벨별 서브클래스 발전 특성'이 부여 주체.
  //   교리: 첫 번째 교리(1)·두 번째 교리(3)… = slug이 '-doctrine'으로 끝나는 발전 특성(평 'doctrine' 선택 특성은 제외).
  //   해당 레벨의 발전 특성이 있으면 거기에, 없으면 서브클래스 선택 특성(subParent)에 귀속.
  const advByLevel = {};
  roster.forEach(f => {
    if (f.lv > curLevel) return;
    const s = String(f.slug || f.id || '');
    if (/-doctrine$/.test(s)) advByLevel[f.lv] = featSlug(s);   // 발전 특성 앵커(클래스별 확장 지점)
  });
  const subKindFeat = roster.find(f => f.kind === 'subclass' && f.lv <= curLevel);
  const subParent = subKindFeat ? psl(subKindFeat) : null;
  const subclassParentFor = lv => advByLevel[lv] || subParent;   // 레벨 맞는 발전 특성 → 없으면 선택 특성
  const push = (k, v) => { if (!k) return false; (out.childrenOf[k] = out.childrenOf[k] || []).push(v); return true; };
  // 부여 재주 — _auto만. 특성 자체(성장표 로스터)는 프라이머리 박스이므로 제외.
  ['special', 'class', 'general', 'skill', 'ancestry', 'other'].forEach(cat => {
    (state.feats[cat] || []).forEach(f => {
      if (!f || !f._auto) return;
      const sl = featSlug(f);
      if (out.primary.has(sl)) return;
      const child = { kind: 'feat', slug: sl, name: f.name, obj: f, lv: f.level || 1, _fromSub: !!f._subclass };
      const parent = f._grantedBy ? featSlug(f._grantedBy) : (f._subclass ? subclassParentFor(f.level || 1) : null);
      if (!push(parent, child)) out.orphanFeats.push(child);
    });
  });
  // 부여 주문 — 출처(재주/서브클래스) 있는 것만. 무출처 클래스 자동주문은 주문 탭 담당.
  const subName = subIsThis ? (sub.name_ko || '').split(' (')[0].trim() : '';
  ['focus', 'innate', 'known', 'cantrip'].forEach(ring => {
    (state.spells[ring] || []).forEach(s => {
      if (!s || (!s._auto && !s._sourceFeat && !s._heritage)) return;
      const _subSourced = !s._sourceFeat && subName && s._source && String(s._source).split(' (')[0].trim() === subName;
      const child = { kind: 'spell', slug: spellSlug(s), name: (s.name || spellDisplay(s)), obj: s, ring, _fromSub: !!_subSourced };
      const parent = s._sourceFeat ? featSlug(s._sourceFeat)
        : (_subSourced ? subclassParentFor(1) : null);
      if (parent) push(parent, child);
    });
  });
  return out;
}

// 부여 항목(재주/주문) 한 줄 — 자신이 다시 부여하는 것(예: 영역 입문→집중 주문)을 재귀 중첩.
function _growthGrantChildHtml(child, gm, depth) {
  const isSpell = child.kind === 'spell';
  const dataObj = isSpell ? (typeof getSpell === 'function' && getSpell(child.slug))
                          : (typeof getFeat === 'function' && getFeat(child.slug));
  const icRaw = (dataObj && typeof iconImg === 'function') ? iconImg(isSpell ? 'spell' : 'feat', dataObj, 'gcf-cic') : '';
  const ic = (icRaw && String(icRaw).indexOf('<') === 0) ? icRaw : `<span class="gcf-emoji">${isSpell ? '✨' : '🎖'}</span>`;
  const nm = (child.name || '').split(' (')[0].trim() || (dataObj && (dataObj.name_ko || dataObj.name_en)) || child.slug;
  const badge = isSpell ? '부여 주문' : '부여 재주';
  const kids = depth < 4 ? (gm.childrenOf[child.slug] || []) : [];
  const kidsHtml = kids.length ? `<div class="gcf-grants">${kids.map(c => _growthGrantChildHtml(c, gm, depth + 1)).join('')}</div>` : '';
  return `<div class="gcf-grant"><span class="gcf-gic">${ic}</span><span class="gcf-gname">${nm}</span><span class="gcf-gbadge">${badge}</span></div>${kidsHtml}`;
}

// 서브클래스 변형 특성 해소(데이터 기반): 특성 desc가 `@link[feats.<슬러그>-<변형>]` 목록이면
//   (예: 첫 번째 교리 → 은둔 클레릭/전사 사제) 선택된 서브클래스에 맞는 변형 특성의 desc로 대체.
//   미선택 시 프롬프트 반환. 하드코딩 없이 desc의 @link 후보 + 서브클래스 name_en 매칭으로 판정.
function _subclassVariantDesc(genericSlug, desc) {
  if (!desc || !genericSlug) return null;
  const cands = [];
  // 런타임 desc는 enrich 후 `data-ref="feats.X"`, 원본은 `@link[feats.X]` — 둘 다 매칭.
  const re = /(?:@link\[feats\.|data-ref="feats\.)([a-z0-9-]+)/g; let m;
  while ((m = re.exec(desc))) { if (m[1].startsWith(genericSlug + '-') && m[1] !== genericSlug && !cands.includes(m[1])) cands.push(m[1]); }
  if (cands.length < 2) return null;   // 변형 선택 목록(2+ 옵션)이 아니면 일반 특성 — 그대로 둠.
  const cls = state.selectedClass;
  const sub = state.selectedSubclass;
  if (!sub || (cls && sub.class_id !== cls.id)) {
    let stype = '서브클래스';
    try { const s = (typeof SUBCLASS_DB !== 'undefined' && cls) ? SUBCLASS_DB.find(x => x.class_id === cls.id) : null; if (s && s.subclass_type) stype = s.subclass_type; } catch (e) {}
    return { prompt: `아직 ${stype}를 선택하지 않았습니다. 선택하면 해당 ${stype}의 혜택이 여기에 표시됩니다.` };
  }
  const key = String(sub.name_en || sub.id || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const hit = cands.find(c => c.slice(genericSlug.length + 1) === key)
           || cands.find(c => { const suf = c.slice(genericSlug.length + 1); return key && suf.startsWith(key); });
  if (!hit) return null;
  const fd = (typeof getFeat === 'function') ? (getFeat(hit) || null) : null;
  const d = fd && (fd.desc || fd.summary);
  return d ? { desc: d } : null;
}

// 클래스/서브클래스 특성 박스 — 헤더(특성명) + 부여 항목 중첩. opts.granted=출처 없는 부여재주(orphan) 표기.
function _growthFeatureBoxHtml(f, lv, gm, opts) {
  const slug = featSlug(f.slug || f.id || f.name_en || f.name_ko);
  const featData = (typeof getFeat === 'function') ? (getFeat(slug) || getFeat(f.name_en) || getFeat(f.name_ko)) : null;
  const icRaw = (featData && typeof iconImg === 'function') ? iconImg('feat', featData, 'gcf-ic') : '';
  const ic = (icRaw && String(icRaw).indexOf('<') === 0) ? icRaw : '<span style="font-size:11px;">⚡</span>';
  const kids = gm.childrenOf[slug] || [];
  const kidsHtml = kids.length ? `<div class="gcf-grants">${kids.map(c => _growthGrantChildHtml(c, gm, 1)).join('')}</div>` : '';
  const nameKo = (f.name_ko || (featData && featData.name_ko) || slug).split(' (')[0].trim();
  const nameEn = f.name_en || (featData && featData.name_en) || '';
  const badge = (opts && opts.granted) ? `<span class="gcf-gbadge">${opts.grantedFrom ? String(opts.grantedFrom).replace(/[<>&"]/g, '') + ' 부여' : '부여 재주'}</span>` : '';
  // 무료 재주(배경 부여)는 예시(Pathbuilder)처럼 특성 배지(General·Skill 등)도 함께 표시.
  let _traitsHtml = '';
  if (opts && opts.freeFeat && featData && Array.isArray(featData.traits) && featData.traits.length && typeof traitTag === 'function') {
    _traitsHtml = `<div class="gcf-traits">${featData.traits.map(t => traitTag(t)).join(' ')}</div>`;
  }
  // 클릭 아코디언: 설명(+부여 재주/주문)을 접었다 펼침.
  let _desc = (opts && opts.descOverride != null) ? opts.descOverride : (featData ? (featData.desc || featData.summary || '') : '');
  // 서브클래스 변형 특성(첫 번째 교리 등)은 선택한 서브클래스의 혜택 설명으로 대체(미선택=프롬프트).
  const _variant = (opts && opts.descOverride != null) ? null : _subclassVariantDesc(slug, _desc);
  let descHtml = '';
  if (_variant && _variant.prompt) {
    descHtml = `<div class="gcf-desc gcf-desc-prompt">${_variant.prompt}</div>`;
  } else {
    if (_variant && _variant.desc) _desc = _variant.desc;
    descHtml = _desc ? `<div class="gcf-desc">${typeof resolveDescRefs === 'function' ? resolveDescRefs(_desc) : _desc}</div>` : '';
  }
  // 하위 선택(kind:'choice' 특성 — 드루이드 레시 패밀리어·자연의 목소리 등): 서브클래스를 빌더에서 고르면
  //   그 특성 박스가 뜨고, 여기서 하위 선택. 미선택이면 헤더에 「선택 필요」 표시(구: 클래스 모달에서만 가능했음).
  const _choiceHtml = (typeof _growthFeatureChoiceHtml === 'function') ? _growthFeatureChoiceHtml(f) : '';
  const _needBadge = '';
  const hasBody = !!(descHtml || kidsHtml || _traitsHtml);
  return `<div class="growth-slot filled gcf-box">
    <div class="gcf-main${hasBody ? ' gcf-clickable' : ''}"${hasBody ? ' onclick="_toggleGcfInline(this)"' : ''}>
      <span class="gcf-fic">${ic}</span>
      <span class="gcf-fname">${nameKo} <span class="gcf-fen">${nameEn}</span>${(typeof featCostGlyph==='function')?featCostGlyph(featData, slug):''}</span>${badge}${_needBadge}
      ${hasBody ? '<span class="gcf-chev">▾</span>' : ''}
    </div>
    ${hasBody ? `<div class="gcf-body">${_traitsHtml}${kidsHtml}${descHtml}</div>` : ''}
  </div>${_choiceHtml}`;
}

// 성장 빌더: 시야/감각 박스 — 혈통 base 시야(+유산 상승)를 Pathbuilder처럼 특성 박스로 표시.
//   아이콘 = FVTT 매칭(암시야=darkvision 주문 아이콘 등). 설명 = VISION_DEFS.desc(정본).
const VISION_ICON_REL = {
  'low-light':          'systems/pf2e/icons/spells/light.webp',
  'darkvision':         'systems/pf2e/icons/spells/darkvision.webp',
  'greater-darkvision': 'systems/pf2e/icons/spells/true-seeing.webp',
};
function _growthVisionBoxHtml() {
  const vid = state.vision || (state.selectedAncestry && state.selectedAncestry.vision) || 'none';
  if (!vid || vid === 'none') return '';
  const def = (typeof VISION_DEFS !== 'undefined') ? VISION_DEFS.find(v => v.id === vid) : null;
  if (!def) return '';
  const rel = VISION_ICON_REL[vid];
  const ic = rel
    ? `<img class="item-icon gcf-ic" src="data/icons/${rel}" loading="lazy" onerror="this.style.display='none'">`
    : '<span style="font-size:11px;">👁</span>';
  const nameKo = def.name_ko || vid;
  const nameEn = def.name_en || '';
  const desc = def.desc || '';
  const hasBody = !!desc;
  return `<div class="growth-slot filled gcf-box">
    <div class="gcf-main${hasBody ? ' gcf-clickable' : ''}"${hasBody ? ' onclick="_toggleGcfInline(this)"' : ''}>
      <span class="gcf-fic">${ic}</span>
      <span class="gcf-fname">${nameKo} <span class="gcf-fen">${nameEn}</span></span>
      ${hasBody ? '<span class="gcf-chev">▾</span>' : ''}
    </div>
    ${hasBody ? `<div class="gcf-body"><div class="gcf-desc">${desc}</div></div>` : ''}
  </div>`;
}

// ── 신규(완전 빈) 캐릭터 기본 빌드 — "아무것도 선택되지 않은 상태" 방지(사용자 지시 2026-07-26) ──
//   혈통/클래스/배경이 모두 비어있을 때만 기본값을 채운다(부분 빌드·저장 캐릭터는 건드리지 않음).
//   각 확정(confirmModal)과 동일한 apply* 경로를 써서 숙련/부스트/특성까지 정상 파생.
const DEFAULT_BUILD = { ancestry: 'human', class: 'fighter', background: 'warrior' };
function _setCoreBtn(id, obj) {
  const btn = document.getElementById(id);
  if (btn && obj) { btn.textContent = obj.en ? `${obj.name} (${obj.en})` : obj.name; btn.classList.add('filled'); }
}
function applyDefaultBuild() {
  if (state.selectedClass || state.selectedAncestry || state.selectedBackground) return false;
  if (typeof PF2eClass === 'undefined' || !PF2eClass.getClassLegacy) return false;
  // 혈통
  const anc = PF2eAnc.getAncestryLegacy(DEFAULT_BUILD.ancestry) || (PF2eAnc.ancestryList && PF2eAnc.ancestryList()[0]);
  if (anc) { state.selectedAncestry = anc; if (typeof applyAncestryDefaults === 'function') applyAncestryDefaults(anc); _setCoreBtn('btn-ancestry', anc); }
  // 배경
  const bg = PF2eBg.getBackgroundLegacy(DEFAULT_BUILD.background) || (PF2eBg.backgroundList && PF2eBg.backgroundList()[0]);
  if (bg) { state.selectedBackground = bg; if (typeof applyBackgroundInfo === 'function') applyBackgroundInfo(bg); _setCoreBtn('btn-background', bg); }
  // 클래스 (숙련/특성 파생을 위해 마지막)
  const cls = PF2eClass.getClassLegacy(DEFAULT_BUILD.class) || (PF2eClass.classList && PF2eClass.classList()[0]);
  if (cls) { state.selectedClass = cls; if (typeof applyClassDefaults === 'function') applyClassDefaults(cls); _setCoreBtn('btn-class', cls); if (typeof applyClassFeatures === 'function') applyClassFeatures(); }
  if (typeof recalcAll === 'function') recalcAll();
  if (typeof renderGrowthPlan === 'function') renderGrowthPlan();
  return true;
}
// 부팅 완료 시점에 호출(_checkReady) — 완전 빈 캐릭터면 카탈로그 준비 후 기본 빌드 적용.
function _maybeApplyDefaultBuild() {
  // GM 세션 시트 조회(?gmsession)에선 기본 빌드(파이터 1레벨)를 적용하지 않는다 — 플레이어 캐릭터 로드 중.
  //   (이게 로드 전에 잠깐 적용되면 "1레벨 시트가 먼저 뜨는" 현상 유발)
  try { if (new URLSearchParams(location.search).get('gmsession')) return; } catch (e) {}
  if (state.selectedClass || state.selectedAncestry || state.selectedBackground) return;
  const go = () => { try { applyDefaultBuild(); } catch (e) { console.warn('[defaultBuild]', e); } };
  if (typeof catalogsReady === 'function' && !catalogsReady() && typeof _ensureAllCatalogs === 'function') _ensureAllCatalogs().then(go);
  else go();
}

// 성장 빌더: kind:'choice' 특성의 하위 선택 렌더(EFFECTS_DB choice 옵션). 값=state.classFeatureChoices[slug].
var _gcfChoiceShown = new Set();   // 이번에 그린 특성 선택 칸(특성 slug) — renderGrowthPlan 이 그릴 때마다 비운다
function _growthFeatureChoiceDef(f) {
  if (!f || f.kind !== 'choice') return null;
  const slug = f.slug || f.id; if (!slug) return null;
  const def = (typeof EFFECTS_DB !== 'undefined') ? EFFECTS_DB[slug] : null;
  const ch = def && def.choice;
  if (!ch || !Array.isArray(ch.options) || !ch.options.length) return null;
  return { slug, ch };
}
// 다른 선택 칸과 같은 모양의 줄. 누르면 고르는 창이 열린다(특성 상자 바로 아래에 놓인다).
function _growthFeatureChoiceHtml(f) {
  const d = _growthFeatureChoiceDef(f); if (!d) return '';
  _gcfChoiceShown.add(d.slug);   // 이 특성의 선택 칸이 화면에 있다 — 같은 선택을 아래 목록에 또 내놓지 않는다
  const cur = (state.classFeatureChoices && state.classFeatureChoices[d.slug]) || '';
  const o = cur ? d.ch.options.find(x => x.option_id === cur) : null;
  const fd = o && typeof getFeat === 'function' ? getFeat(o.option_id) : null;
  return _growthFieldHTML(fd ? _slotCircle('feat', fd, '🧩') : '🧩', d.ch.label || '선택', o ? (o.option_name || o.name || o.option_id) : '', false,
    `openFeatureChoicePicker('${d.slug}')`, cur ? `_onGrowthFeatureChoice('${d.slug}','')` : null);
}
function openFeatureChoicePicker(slug) {
  const d = _growthFeatureChoiceDef({ kind: 'choice', slug }); if (!d) return;
  const fdOf = id => (typeof getFeat === 'function' ? getFeat(id) : null);
  _openChoicePicker({
    title: /선택$/.test(d.ch.label || '') ? d.ch.label : (d.ch.label || '') + ' 선택', modalType: 'choice-pick',
    options: d.ch.options.map(o => ({ id: o.option_id, name: o.option_name || o.name || o.option_id,
      nameEn: (fdOf(o.option_id) || {}).name_en || '', desc: () => { const x = fdOf(o.option_id); return x ? _choiceDescHtml(x.desc || x.summary || '') : (o.desc || ''); } })),
    current: (state.classFeatureChoices && state.classFeatureChoices[slug]) || null,
    onSelect: id => { closeModal(); _onGrowthFeatureChoice(slug, id); },
  });
}
function _onGrowthFeatureChoice(slug, val) {
  if (!state.classFeatureChoices) state.classFeatureChoices = {};
  state.classFeatureChoices[slug] = val || '';
  if (typeof applyClassFeatures === 'function') applyClassFeatures();
  if (typeof recalcAll === 'function') recalcAll();   // renderGrowthPlan/save는 recalcAll 내부
}

// 소서러 혈통 표본(드라코닉 용 종류·원소·지니) 하위선택 — 값=state.bloodlineExemplar(전통·2번째 기술이 여기서 파생).
function _bloodlineExemplarLabel(blId) {
  return ({ 'bloodline-draconic': '드라코닉 표본', 'bloodline-elemental': '원소', 'bloodline-genie': '지니 유형' })[blId] || '표본';
}
function _bloodlineExemplarMeta(e) {
  const skKo = sk => (typeof SKILLS !== 'undefined' ? ((SKILLS.find(s => s.id === sk) || {}).name || sk) : sk);
  const TR = { arcane: '비전', divine: '신성', occult: '오컬트', primal: '원시' };
  const DM = { piercing: '관통', slashing: '참격', bludgeoning: '타격', fire: '화염', cold: '냉기', acid: '산성', electricity: '전기', sonic: '음파', mental: '정신', poison: '독', force: '역장', spirit: '영혼' };
  return [e.tradition ? '전통 ' + (TR[e.tradition] || e.tradition) : '', e.skill ? '기술 ' + skKo(e.skill) : '', e.damage ? '피해 ' + (DM[e.damage] || e.damage) : ''].filter(Boolean);
}
function _growthBloodlineExemplarHTML(blId, bl) {
  const cur = state.bloodlineExemplar || '';
  const e = cur ? bl.exemplars.find(x => x.name_en === cur) : null;
  return _growthFieldHTML('🧬', _bloodlineExemplarLabel(blId), e ? e.name_ko + ' (' + e.name_en + ')' : '', false,
    `openBloodlineExemplarPicker('${blId}')`, cur ? "_onGrowthBloodlineExemplar('')" : null);
}
function openBloodlineExemplarPicker(blId) {
  const bl = (typeof BLOODLINE_DB !== 'undefined') ? BLOODLINE_DB[blId] : null;
  if (!bl || !Array.isArray(bl.exemplars)) return;
  _openChoicePicker({
    title: _bloodlineExemplarLabel(blId) + ' 선택', modalType: 'choice-pick',
    hint: '고르면 주문 전통과 추가 기술이 정해집니다.',
    options: bl.exemplars.map(e => { const m = _bloodlineExemplarMeta(e); return { id: e.name_en, name: e.name_ko, nameEn: e.name_en, tag: m[0] || '', desc: m.map(x => '<div>' + x + '</div>').join('') }; }),
    current: state.bloodlineExemplar || null,
    onSelect: id => { closeModal(); _onGrowthBloodlineExemplar(id); },
  });
}
function _onGrowthBloodlineExemplar(val) {
  state.bloodlineExemplar = val || null;
  if (typeof recalcAll === 'function') recalcAll();   // 전통/2번째 기술 재파생 + renderGrowthPlan/save
}

// ── 재주·특성이 요구하는 선택 (계산 코어 sheet.choices) ──
//   전용 칸(서브클래스·신격·기술 훈련 등)이나 재주 선택 창에서 이미 답한 것은 여기 나오지 않는다.
//   아직 답이 없는 것과, 여기서 답한 것만 보인다. 답은 state.coreChoices[항목 열쇠][선택 이름]에 둔다(출처 기준).
function _coreChoiceAnswered(c) {
  const m = state.coreChoices && state.coreChoices[c.key];
  return !!(m && m[c.flag] != null);
}
// ── 규칙으로 받은 재주·특성 (계산 코어의 항목 목록에서) ──
//   재주가 다른 재주를 주거나(추락 구르기 → 고양이 낙법), 혈통·유산이 특성을 주는 경우(예리한 눈, 발톱) 등
//   옛 부여 트리가 그리지 못하던 것을 코어의 grantedBy 로 찾아 그 레벨에 상자로 보여 준다.
//   반환: { [lv]: { anc: [...], other: [...] } } — anc 는 혈통·유산·배경이 준 것(1레벨 특성 묶음에), other 는 재주·특성이 준 것.
function _growthCoreGrants(gm) {
  const out = {};
  let S = null; try { S = (typeof PFBridge !== 'undefined' && PFBridge.current) ? PFBridge.current() : null; } catch (e) { S = null; }
  if (!S || !Array.isArray(S.items) || typeof featSlug !== 'function') return out;
  // 이미 화면에 나오는 것: 클래스 특성과 그 아래 부여 트리, 출처 없는 부여 재주, 고른 재주, 선택으로 고른 것, 배경 무료 재주
  const shown = new Set(gm.primary || []);
  const walk = (slug, d) => { for (const c of ((gm.childrenOf || {})[slug] || [])) { if (c.kind === 'feat') shown.add(c.slug); if (d < 4) walk(c.slug, d + 1); } };
  (gm.primary || new Set()).forEach(sl => walk(sl, 0));
  (gm.orphanFeats || []).forEach(o => { shown.add(o.slug); walk(o.slug, 0); });
  Object.values(state.feats || {}).forEach(arr => (arr || []).forEach(f => { if (f && !f._auto && !f._fromHeritage && !f._grantedBy && !f._fromFeat) shown.add(featSlug(f)); }));   // 직접 고른 재주만
  (S.choices || []).forEach(c => { if (c.valueSlug) shown.add(c.valueSlug); });
  try { const be = state.selectedBackground && typeof getBackgroundEffects === 'function' ? getBackgroundEffects(state.selectedBackground) : null; if (be && be.feat_id) shown.add(featSlug(be.feat_id)); } catch (e) {}
  const typeOf = slug => { const x = S.items.find(i => i.slug === slug); return x ? x.type : null; };
  const SKIP = new Set(['pet', 'additional-lore']);   // 내부용 항목 · 지식 목록에 이미 나오는 것
  for (const it of S.items) {
    if (it.type !== 'feat' || !it.grantedBy || it.category === 'classfeature' || SKIP.has(it.slug) || shown.has(it.slug)) continue;
    if (it.alias && it.alias === it.grantedBy) continue;   // 클래스 특성 「방패 막기」가 같은 이름의 재주를 건네는 경우: 특성 상자 하나로 충분하다
    shown.add(it.slug);
    const lv = Math.max(1, it.level || 1), gt = typeOf(it.grantedBy);
    const o = out[lv] || (out[lv] = { anc: [], other: [] });
    (gt === 'ancestry' || gt === 'heritage' || gt === 'background' ? o.anc : o.other).push(it);
  }
  return out;
}
function _growthCoreGrantBoxes(list, lv, gm) {
  let S = null; try { S = PFBridge.current(); } catch (e) { S = null; }
  const srcName = slug => { const x = S && S.items.find(i => i.slug === slug); return x ? String(x.name || '').split(' (')[0] : ''; };
  return (list || []).map(it => {
    try {
      const src = srcName(it.grantedBy);
      return _growthFeatureBoxHtml({ slug: it.slug, id: it.slug, name_ko: it.name, name_en: it.nameEn !== it.name ? it.nameEn : '' }, lv, gm, { granted: true, grantedFrom: src });
    } catch (e) { return ''; }
  }).join('');
}

// 전용 칸(서브클래스·신격)이 답하는 선택인가 — 아직 답이 없어도 그 칸이 화면에 있으므로 여기에 또 내놓지 않는다.
function _coreChoiceHasOwnSlot(c, opts) {
  if (!opts || !opts.length) return false;
  const cls = state.selectedClass;
  // 소서러 혈통 표본 칸이 있는 혈통의 선택(용 종류·원소·지니)
  const sub = state.selectedSubclass;
  if (sub && c.item === sub.id && typeof BLOODLINE_DB !== 'undefined' && BLOODLINE_DB[sub.id] && (BLOODLINE_DB[sub.id].exemplars || []).length) return true;
  if (cls && typeof SUBCLASS_DB !== 'undefined' && typeof _classSubclassLabel === 'function' && _classSubclassLabel(cls)) {
    const ids = new Set(SUBCLASS_DB.filter(x => x.class_id === cls.id).map(x => x.id));
    if (opts.some(o => o.slug && ids.has(o.slug))) return true;
  }
  if (typeof _getDeity === 'function' && ((cls && typeof _classHasInlineDeity === 'function' && _classHasInlineDeity(cls)) || (typeof _buildUsesDeity === 'function' && _buildUsesDeity())) && opts.every(o => o.slug && _getDeity(o.slug))) return true;
  return false;
}
// 선택 하나를 선택 칸 한 줄로 (고른 것이 재주·특성이면 그 상자를 바로 아래에)
function _coreChoiceRowHtml(S, c, lv, gm, opts, sub) {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const prompt = String(c.prompt || '선택').replace(/[.。]\s*$/, '');
  const label = sub ? esc(prompt) : `${esc(c.itemName)} <span class="growth-slot-sub">${esc(prompt)}</span>`;   // 재주 칸 아래에서는 재주 이름을 되풀이하지 않는다
  const clear = c.value != null && c.how !== 'single' && c.how !== 'app' ? `_onCoreChoice(${c.index}, '')` : null;
  let out;
  if (opts && !opts.length) {
    out = _growthSlotSkeleton({ value: '', onclick: '', icon: '🧩', label, bodyExtra: '<div class="growth-slot-note">고를 수 있는 것이 없습니다 — 앞선 선택을 먼저 하세요</div>' }).replace('class="growth-slot ', 'class="growth-slot growth-slot-off ');
  } else {
    const cur = c.value == null ? null : JSON.stringify(c.value);
    const o = (opts && cur != null) ? opts.find(x => JSON.stringify(x.value) === cur) : null;
    const icon = (o && o.img) ? _slotCircle('feat', { img: o.img, name: o.label }, '🧩') : '🧩';
    out = _growthFieldHTML(icon, label, c.value == null ? '' : esc(c.valueLabel != null ? c.valueLabel : c.value), false, `openCoreChoicePicker(${c.index})`, clear);
  }
  if (sub) out = out.replace('class="growth-slot ', 'class="growth-slot growth-slot-child ');
  if (c.valueSlug && c.valueType === 'feat' && gm && typeof getFeat === 'function' && getFeat(c.valueSlug)) {
    try { out += _growthFeatureBoxHtml({ slug: c.valueSlug, id: c.valueSlug, name_ko: c.valueLabel }, lv, gm, { granted: true }); } catch (e) {}
  }
  return out;
}
// 재주 칸 바로 아래: 그 재주가 묻는 선택(Pathbuilder 처럼 재주를 고르면 그 아래에 칸이 생긴다)
//   코어가 묻는 것 → 코어 선택 칸. 코어에 없고 옛 효과표에만 있는 것(무기 숙련·선호 지형 등) → 같은 모양의 칸.
var _gcfSlotShown = new Set();   // 이번에 재주 칸 아래에 그린 선택(slot id) — 레벨 아래 목록에서 뺀다
function _growthFeatSlotChoicesHtml(lv, key, featType, value, gm) {
  if (!value) return '';
  const SLOT = { ancestryFeat: 'ancestry', classFeat: 'class', skillFeat: 'skill', generalFeat: 'general', archetypeFeat: 'archetype' };
  const slotId = SLOT[key] + '-' + lv;
  let S = null; try { S = (typeof PFBridge !== 'undefined') ? PFBridge.current() : null; } catch (e) { S = null; }
  let out = '', n = 0;
  if (S && Array.isArray(S.choices)) {
    for (const c of S.choices) {
      if (c.slot !== slotId) continue;
      if (c.how === 'single' || c.how === 'app') { n++; continue; }
      let opts = null; try { opts = PFCore.optionsFor(S, c.index); } catch (e) { opts = null; }
      out += _coreChoiceRowHtml(S, c, lv, gm, opts, true); n++;
    }
    if (n) _gcfSlotShown.add(slotId);
  }
  if (!n) out += _legacyFeatChoiceRowHtml(lv, featType, value);
  return out;
}
function _growthCoreChoicesHtml(lv, gm) {
  if (typeof PFBridge === 'undefined' || typeof PFCore === 'undefined') return '';
  let S = null; try { S = PFBridge.current(); } catch (e) { S = null; }
  if (!S || !Array.isArray(S.choices)) return '';
  let out = '';
  for (const c of S.choices) {
    const cl = Math.max(1, c.level || 0);
    if (cl !== lv) continue;
    if (c.slot && _gcfSlotShown.has(c.slot)) continue;   // 재주 칸 아래에 이미 나왔다
    const mine = _coreChoiceAnswered(c);
    if (c.how != null && !mine) continue;
    let opts = null; try { opts = PFCore.optionsFor(S, c.index); } catch (e) { opts = null; }
    if (!mine && (_gcfChoiceShown.has(c.item) || _coreChoiceHasOwnSlot(c, opts))) continue;
    out += _coreChoiceRowHtml(S, c, lv, gm, opts, false);
  }
  return out ? `<div class="growth-core-choices">${out}</div>` : '';
}
// ── 옛 효과표에만 있는 재주 선택(코어가 묻지 않는 것) ──
function _legacyFeatChoiceInfo(featType, lv, value) {
  if (typeof _getFeatEffectsDef !== 'function' || typeof featSlug !== 'function') return null;
  const slug = featSlug(value); if (!slug) return null;
  const def = _getFeatEffectsDef(slug); const ch = def && def.choice; if (!ch) return null;
  const isDomain = ch.id === 'cho-domain-initiate' || ch.id === 'cho-advanced-domain';
  if (!(ch.type === 'skill' || isDomain || (ch.type === 'custom' && ch.options && ch.options.length))) return null;   // 선택지 없는 목록(무기 숙련·선호 지형 등 아직 자동화하지 않은 것)은 칸을 만들지 않는다
  const rec = (state.feats[featType] || []).find(f => f && f.level === lv && featSlug(f) === slug); if (!rec) return null;
  let options = [];
  if (isDomain) {
    const deity = (state.deity && typeof _getDeity === 'function') ? _getDeity(state.deity) : null;
    let ds = (deity && Array.isArray(deity.domains)) ? deity.domains.slice() : [];
    if (ch.id === 'cho-advanced-domain') { const ini = new Set(); Object.values(state.feats).flat().forEach(f => { if (f && featSlug(f) === 'domain-initiate' && f.choice) ini.add(f.choice); }); ds = ds.filter(x => ini.has(x)); }
    options = ds.map(x => { const d = (typeof DOMAIN_DB !== 'undefined') ? DOMAIN_DB[x] : null; return { id: x, name: (d && d.name) || x, nameEn: (d && d.name_en) || '', desc: () => _coreOptionDesc({ value: x }) }; });
  } else if (ch.type === 'custom') {
    options = ch.options.map(o => ({ id: o.id, name: o.name, desc: o.desc || '' }));
  } else {
    const minRank = (ch.filter && ch.filter.min_rank) || 0;
    options = ((typeof SKILLS !== 'undefined') ? SKILLS.filter(x => !x.isLore) : []).filter(x => !minRank || x.id === rec.choice || parseInt((document.getElementById('sk-prof-' + x.id) || {}).value || 0) >= minRank).map(x => ({ id: x.id, name: x.name, nameEn: x.en || '' }));
  }
  return { slug, ch, rec, options, name: (typeof getFeat === 'function' && getFeat(slug) ? getFeat(slug).name_ko : null) || String(value).split(' (')[0] };
}
function _legacyFeatChoiceRowHtml(lv, featType, value) {
  const x = _legacyFeatChoiceInfo(featType, lv, value); if (!x) return '';
  const cur = x.rec.choice ? x.options.find(o => o.id === x.rec.choice) : null;
  const label = x.ch.label || '선택';
  const args = `'${featType}',${lv},'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;')}'`;
  if (!x.options.length) return _growthSlotSkeleton({ value: '', onclick: '', icon: '🧩', label, bodyExtra: '<div class="growth-slot-note">고를 수 있는 것이 없습니다 — 앞선 선택을 먼저 하세요</div>' }).replace('class="growth-slot ', 'class="growth-slot growth-slot-off growth-slot-child ');
  return _growthFieldHTML('🧩', label, cur ? cur.name : (x.rec.choice || ''), false, `openLegacyFeatChoicePicker(${args})`, x.rec.choice ? `_setLegacyFeatChoice(${args},'')` : null).replace('class="growth-slot ', 'class="growth-slot growth-slot-child ');
}
function openLegacyFeatChoicePicker(featType, lv, value) {
  const x = _legacyFeatChoiceInfo(featType, lv, value); if (!x || !x.options.length) return;
  const hasDesc = x.options.some(o => o.desc);
  _openChoicePicker({ title: x.name + ' · ' + (x.ch.label || '선택'), modalType: 'choice-pick', hint: x.ch.label || '', direct: !hasDesc,
    options: x.options, current: x.rec.choice || null, onSelect: id => { closeModal(); _setLegacyFeatChoice(featType, lv, value, id); } });
}
function _setLegacyFeatChoice(featType, lv, value, id) {
  const slug = featSlug(value);
  const rec = (state.feats[featType] || []).find(f => f && f.level === lv && featSlug(f) === slug); if (!rec) return;
  if (id) rec.choice = id; else delete rec.choice;
  if (typeof recalcAll === 'function') recalcAll();
}
// 코어 선택 칸에서 고른 값을 옛 효과표가 읽는 재주 기록(choice)에도 적는다 — 기술 훈련 칸·지식 목록 등 옛 경로가 같은 값을 보게.
function _syncLegacyFeatChoice(S, c, o, text, cleared) {
  if (!c.slot || typeof featSlug !== 'function' || typeof _getFeatEffectsDef !== 'function') return;
  if (S.choices.find(x => x.key === c.key) !== c) return;   // 옛 값은 그 재주의 첫 선택 하나에만 대응한다
  const lv = +String(c.slot).split('-').pop();
  const rec = Object.values(state.feats || {}).flat().find(f => f && f.level === lv && featSlug(f) === c.item); if (!rec) return;
  const def = _getFeatEffectsDef(c.item); const ch = def && def.choice; if (!ch) return;
  if (cleared) { delete rec.choice; return; }
  if (ch.type === 'lore') { if (text != null) rec.choice = text; return; }
  if (!o) return;
  const n = x => String(x).toLowerCase().replace(/\(.*?\)/g, '').replace(/[\s_-]+/g, '');
  const keys = [(o.value && typeof o.value === 'object') ? o.value.slug : o.value, o.slug, o.label].filter(x => x != null).map(n);
  let cands = null;
  if (ch.id === 'cho-domain-initiate' || ch.id === 'cho-advanced-domain') { if (typeof o.value === 'string') rec.choice = o.value; return; }
  if (ch.type === 'skill') cands = ((typeof SKILLS !== 'undefined') ? SKILLS.filter(x => !x.isLore) : []).map(x => ({ id: x.id, name: x.name, en: x.en }));
  else if (ch.type === 'custom' && ch.options) cands = ch.options.map(x => ({ id: x.id, name: x.name }));
  else if (/^(feat_pick|ancestry_pick|weapon_pick|spell_cantrip|spell_rank)$/.test(ch.type)) { if (o.slug) rec.choice = o.slug; return; }   // 옛 값도 그 항목의 slug
  else return;   // 여러 개 고르기: 옛 값의 꼴이 달라 건드리지 않는다
  const hit = cands.find(x => keys.includes(n(x.id))) || cands.find(x => keys.includes(n(x.name)) || (x.en && keys.includes(n(x.en))));
  if (hit) rec.choice = hit.id; else delete rec.choice;
}
// 선택지 설명: 그 선택지가 가리키는 항목(재주·주문·신격…)의 본문
function _choiceDescHtml(html) {
  if (!html) return '';
  try { return typeof resolveDescRefs === 'function' ? resolveDescRefs(html) : html; } catch (e) { return html; }
}
function _coreOptionDoc(o) {
  if (!o || typeof PF2eData === 'undefined') return null;
  try {
    if (typeof o.value === 'string' && o.value.indexOf('Compendium.') === 0) return PF2eData.getByUuid(o.value);
    if (o.slug) { for (const cat of ['feats', 'spells', 'deities', 'heritages', 'actions', 'equipment']) { const d = PF2eData.ref(cat, o.slug); if (d) return d; } }
  } catch (e) {}
  return null;
}
// 선택지 하나의 설명(없으면 ''): 가리키는 항목의 본문, 영역이면 영역 설명과 영역 주문.
function _coreOptionDesc(o) {
  const d = _coreOptionDoc(o);
  if (d) return _choiceDescHtml(PF2eData.enrichDesc ? PF2eData.enrichDesc(PF2eData.descKo(d) || '') : (PF2eData.descKo(d) || ''));
  const dom = (typeof DOMAIN_DB !== 'undefined' && typeof o.value === 'string') ? DOMAIN_DB[o.value] : null;
  if (dom) {
    const sp = id => { const x = id && typeof getSpell === 'function' ? getSpell(id) : null; return x ? (x.name_ko || x.name || id) : ''; };
    const a = sp(dom.initial || dom.initialSpell), b = sp(dom.advanced || dom.advancedSpell);
    return `${dom.desc ? `<p>${dom.desc}</p>` : ''}${a ? `<div>영역 주문: ${a}</div>` : ''}${b ? `<div>상급 영역 주문: ${b}</div>` : ''}`;
  }
  return '';
}
function openCoreChoicePicker(index) {
  let S = null; try { S = PFBridge.current(); } catch (e) { S = null; }
  const c = S && S.choices[index]; if (!c) return;
  let opts = null; try { opts = PFCore.optionsFor(S, index); } catch (e) { opts = null; }
  const prompt = String(c.prompt || '선택').replace(/[.。]\s*$/, '');
  const title = c.itemName + ' · ' + prompt;
  if (!opts) { _openTextChoice({ title, hint: prompt, current: c.value == null ? '' : String(c.value), onSelect: v => { closeModal(); _onCoreChoice(index, v, true); } }); return; }
  if (!opts.length) return;
  const cur = c.value == null ? null : JSON.stringify(c.value);
  const lvs = new Set(opts.map(o => o.level || 0));
  const hasDesc = opts.some(o => _coreOptionDoc(o) || (typeof DOMAIN_DB !== 'undefined' && typeof o.value === 'string' && DOMAIN_DB[o.value]));
  _openChoicePicker({
    title, modalType: 'choice-pick', hint: prompt, direct: !hasDesc,   // 설명이 없는 목록(기술·무기 군 등)은 누르면 바로 고른다
    options: opts.map((o, i) => ({ id: i, name: o.label, tag: (lvs.size > 1 && o.level) ? o.level + '레벨' : '',
      nameEn: () => { const d = _coreOptionDoc(o); if (d) return d.name && d.name !== o.label ? d.name : ''; const dm = (typeof DOMAIN_DB !== 'undefined' && typeof o.value === 'string') ? DOMAIN_DB[o.value] : null; return (dm && dm.name_en) || ''; },
      desc: () => _coreOptionDesc(o) })),
    current: cur == null ? null : opts.findIndex(o => JSON.stringify(o.value) === cur),
    onSelect: i => { closeModal(); _onCoreChoice(index, String(i)); },
  });
}
// 글로 적는 선택(지식 이름 등): 같은 창에서 적고 확정한다.
function _openTextChoice(cfg) {
  _openChoicePicker({ title: cfg.title, modalType: 'choice-pick', hint: cfg.hint, options: [], current: null, onSelect: cfg.onSelect });
  const box = document.getElementById('modal-options');
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  if (box) box.innerHTML = `<div class="choice-text"><div class="choice-text-label">${esc(cfg.hint || '')}</div>
    <input type="text" id="choice-text-input" value="${esc(cfg.current)}" placeholder="직접 입력" onkeydown="if(event.key==='Enter')_confirmTextChoice()">
    <button class="btn btn-confirm-inline" onclick="_confirmTextChoice()">선택 확정</button></div>`;
  const inp = document.getElementById('choice-text-input'); if (inp) setTimeout(() => inp.focus(), 30);
}
function _confirmTextChoice() {
  const inp = document.getElementById('choice-text-input'); const cfg = _choiceCfg;
  if (!inp || !cfg || typeof cfg.onSelect !== 'function') return;
  cfg.onSelect(inp.value.trim());
}
function _onCoreChoice(index, val, isText) {
  let S = null; try { S = PFBridge.current(); } catch (e) { S = null; }
  const c = S && S.choices[index]; if (!c) return;
  if (!state.coreChoices) state.coreChoices = {};
  const m = state.coreChoices[c.key] || (state.coreChoices[c.key] = {});
  if (val === '' || val == null) { delete m[c.flag]; _syncLegacyFeatChoice(S, c, null, null, true); }
  else if (isText) { m[c.flag] = String(val).trim(); _syncLegacyFeatChoice(S, c, null, m[c.flag], false); }
  else { const opts = PFCore.optionsFor(S, index) || []; const o = opts[+val]; if (!o) return; m[c.flag] = o.value; _syncLegacyFeatChoice(S, c, o, null, false); }
  if (!Object.keys(m).length) delete state.coreChoices[c.key];
  if (typeof recalcAll === 'function') recalcAll();   // 다시 계산 + 성장 계획 다시 그림 + 저장
}

// 성장플랜 클래스특성 박스 아코디언 토글
function _toggleGcfInline(headEl) {
  const box = headEl.closest('.gcf-box'); if (!box) return;
  const body = box.querySelector('.gcf-body'); if (!body) return;
  const open = body.classList.toggle('gcf-open');
  headEl.classList.toggle('gcf-head-open', open);
}

function renderGrowthPlan() {
  const container = document.getElementById('growth-plan');
  if (!container) { console.warn('growth-plan container not found'); return; }
  const curLevel = getLevel();
  let html = '';
  _gcfChoiceShown = new Set();
  _gcfSlotShown = new Set();
  try {

  // ── Core Build section (above level progression) ──
  html += `<div class="growth-core-section">`;
  html += `<div class="growth-core-header">핵심 빌드<span style="font-size:10px;color:var(--text2);font-weight:400;margin-left:6px;">Core Build</span></div>`;
  // Ancestry selector
  html += growthSlotWithClearHTML('ancestry-sel',
    state.selectedAncestry ? _slotCircle('ancestry', state.selectedAncestry, '🧬') : '🧬', '혈통 Ancestry',
    state.selectedAncestry ? `${state.selectedAncestry.name} (${state.selectedAncestry.en})` : null,
    "openModal('ancestry')", state.selectedAncestry ? "clearCoreSelection('ancestry')" : null);
  // Background selector
  html += growthSlotWithClearHTML('background-sel',
    state.selectedBackground ? _slotCircle('background', state.selectedBackground, '📜') : '📜', '배경 Background',
    state.selectedBackground ? `${state.selectedBackground.name} (${state.selectedBackground.en})` : null,
    "openModal('background')", state.selectedBackground ? "clearCoreSelection('background')" : null);
  // Class selector
  html += growthSlotWithClearHTML('class-sel',
    state.selectedClass ? _slotCircle('class', state.selectedClass, '⚔') : '⚔', '클래스 Class',
    state.selectedClass ? `${state.selectedClass.name} (${state.selectedClass.en})` : null,
    "openModal('class')", state.selectedClass ? "clearCoreSelection('class')" : null);
  // Deity selector — 상단 상시 슬롯 제거(v0.294). 신격은 클래스가 신격을 쓰거나(클레릭/챔피언),
  //   빌드에 신격 사용 효과(영역 재주 등)가 생겼을 때만 레벨1 정체성 영역에 파생(_buildUsesDeity).
  html += `</div>`;

  const _growthTable = getGrowthTable(state.selectedClass);
  const gm = _growthGrantMap();   // 출처 기반 부여 트리(전 레벨 1회 계산)
  const _coreGrants = _growthCoreGrants(gm);   // 코어가 아는 「받은 재주·특성」 가운데 위 트리에 없는 것
  for (let lv = 1; lv <= curLevel; lv++) {
    const plan = _growthTable[lv];
    if (!plan) continue;
    const g = state.growth[lv] || {};

    html += `<div class="growth-level-header">레벨 ${lv}<span style="font-size:10px;color:var(--text2);font-weight:400;">Level ${lv}</span></div>`;

    // ── 기어 행(카운터형 선택): 능력치 증강 / 기술 훈련(lv1) / 신격 기술(lv1 클레릭) / 기술 증가 ──
    {
      let _gears = '';
      if (plan.boosts) {
        const _bk = lv === 1 ? 'lv1' : `lv${lv}`;
        const _bc = (state.boosts[_bk] || []).filter(Boolean).length;
        _gears += _growthGearHTML(Math.max(0, plan.boosts - _bc), '능력치 증강', 'Set Abilities', `openBoostModal(${lv})`, _bc >= plan.boosts);
      }
      if (lv === 1) {
        const _nSk = state.trainableSkillSlots || 0;
        if (_nSk > 0) {
          const _tr = ((state.growth[1] || {}).skillTraining || []).filter(Boolean).length;
          _gears += _growthGearHTML(Math.max(0, _nSk - _tr), '기술 훈련', 'Skill Training', "growthPickSkillTrainingMulti()", _tr >= _nSk);
        }
        // 택1 클래스 스킬(파이터 곡예/운동 등) — Pathbuilder식 별도 게이지. 그룹마다 하나씩.
        (state.selectedClass && state.selectedClass.choice_skill_groups || []).forEach((grp, gi) => {
          if (!grp || !grp.length) return;
          const _sel = (state.classSkillChoices || [])[gi];
          const _sk = _sel && typeof SKILLS !== 'undefined' ? SKILLS.find(s => s.id === _sel) : null;
          _gears += _growthGearHTML(_sel ? 0 : 1, '클래스 스킬', 'Class Skill', `growthPickClassSkill(${gi})`, !!_sel, _sk ? _sk.name : null);
        });
        if (state.selectedClass && state.selectedClass.deity_skill) {
          // 신격 기술은 선택 항목이 아니라 신격이 자동으로 정함 → 부여 기술을 캡션으로 표시, 클릭=안내.
          const _dsk = _deitySkillName();
          _gears += _growthGearHTML(1, '신격 기술', 'Deity Skill', "openDeitySkillInfo()", !!state.deity, _dsk || null);
        }
      }
      if (plan.skillIncrease) {
        _gears += _growthGearHTML('▲', '기술 증가', 'Skill Increase', `growthPickSkillIncrease(${lv})`, !!g.skillIncrease);
      }
      if (_gears) html += `<div class="growth-gear-row">${_gears}</div>`;
    }

    // Class features at this level — 특성별 개별 박스 + 부여 재주/주문 중첩(출처 기반)
    // 클래스/서브클래스 특성 = 하단 아코디언으로(예시). 여기선 수집만 하고 레벨 끝에 붙임.
    //   ★그룹 순서(사용자 지시): 클래스 선택지 → 클래스 특성 → 혈통/종족 기반 특성(시야) → 배경 기반 특성.
    let _featBoxes = '';           // 클래스 특성
    let _ancestryFeatBoxes = '';   // 혈통/종족 기반 특성(시야 등)
    let _bgFeatBoxes = '';         // 배경 기반 특성(무료 재주 등)
    if (state.selectedClass && typeof CLASS_FEATURE_NAMES !== 'undefined') {
      // 교리/신성한 샘/신격은 선택 UI(피커·필드)가 대체하므로 일반 특성 박스에서 제외.
      //   신격은 아래에서 「신격 Deity」 전용 설명 박스(부여 부분만 발췌)로 노출(예시 Pathbuilder).
      const _choiceSlugs = new Set(['doctrine', 'divine-font', 'deity-cleric']);
      const classFeats = (CLASS_FEATURE_NAMES[state.selectedClass.id]||[]).filter(f => f.lv === lv && !_choiceSlugs.has(f.slug || f.id));
      // 서브클래스 특성 중, 클래스 로스터 특성과 같은 항목(같은 slug 또는 같은 name_en)은 중복 박스이므로 제외.
      //   예: 전투 사제의 「First Doctrine(경갑·평갑 훈련)」 = 제네릭 「첫 번째 교리」와 동일 → 제네릭 박스가 교리별 혜택을 표시하므로 서브 박스 생략.
      const _cfSlugs = new Set(classFeats.map(f => featSlug(f.slug || f.id || f.name_en || f.name_ko)));
      const _cfNames = new Set(classFeats.map(f => String(f.name_en || '').toLowerCase().trim()).filter(Boolean));
      const subFeats = (state.selectedSubclass && state.selectedSubclass.class_id === state.selectedClass.id)
        ? (state.selectedSubclass.features || []).filter(f => {
            if (f.lv !== lv) return false;
            const sl = featSlug(f.slug || f.id || f.name_en || f.name_ko);
            const nm = String(f.name_en || '').toLowerCase().trim();
            return !_cfSlugs.has(sl) && !(nm && _cfNames.has(nm));
          }) : [];
      [...classFeats, ...subFeats].forEach(f => { _featBoxes += _growthFeatureBoxHtml(f, lv, gm); });
      // 「신격 Deity」 설명 박스(예시 Pathbuilder) — 신격 사용 클래스(deity_skill)의 1레벨.
      //   신격이 부여하는 것(기술·선호무기·주문)까지만 발췌(성화/금기 하위 섹션 제외).
      if (lv === 1 && state.selectedClass.deity_skill) {
        let _dd = (typeof getFeat === 'function') ? ((getFeat('deity-cleric') || {}).desc || '') : '';
        if (_dd) {
          const _cut = _dd.search(/<h[1-6]/i); if (_cut > 0) _dd = _dd.slice(0, _cut);
          _featBoxes += _growthFeatureBoxHtml({ slug: 'deity-cleric', name_ko: '신격', name_en: 'Deity' }, lv, gm, { descOverride: _dd });
        }
      }
      // 출처 특성이 로스터에 없는 부여 재주(orphan)도 이 레벨에서 박스로 노출 — 무엇도 누락 없이.
      gm.orphanFeats.filter(o => (o.lv || 1) === lv).forEach(o => {
        _featBoxes += _growthFeatureBoxHtml({ slug: o.slug, name_ko: o.name }, lv, gm, { granted: true });
      });
    }

    // 혈통/종족 기반 특성 — 시야/감각(혈통 base + 유산 상승). Pathbuilder식 특성 박스(FVTT 아이콘).
    if (lv === 1 && typeof _growthVisionBoxHtml === 'function') _ancestryFeatBoxes += _growthVisionBoxHtml();

    // 배경 부여 재주(무료 재주) = 특성 박스로. 클래스 가드 밖 — 클래스 미선택에도 배경만 있으면 표시. 항상 1레벨 부여.
    if (lv === 1 && state.selectedBackground && typeof getBackgroundEffects === 'function') {
      const _beff = getBackgroundEffects(state.selectedBackground);
      if (_beff && _beff.feat_id) {
        _bgFeatBoxes += _growthFeatureBoxHtml({ slug: _beff.feat_id }, lv, gm, { freeFeat: true });
      }
    }

    // Level 1 specials
    if (lv === 1) {
      // Heritage (only if ancestry selected)
      if (state.selectedAncestry) {
        html += growthSlotWithClearHTML('heritage-sel',
          state.selectedHeritage ? _slotCircle('heritage', state.selectedHeritage, '🛡') : '🛡', '유산 Heritage',
          state.selectedHeritage ? state.selectedHeritage.name_ko : null,
          "openModal('heritage')", state.selectedHeritage ? "clearCoreSelection('heritage')" : null);
      }
      // 정체성 선택 필드(클레릭식 패턴, Pathbuilder식 라벨+박스). 신격 불일치는 값 유지 + 「선행조건 불일치」.
      //   신격·성별화 = 신격 사용 클래스(클레릭 deity_skill · 챔피언 deity-champion). 신성원천 = 클레릭 전용.
      //   서브클래스(정체성) = 클레릭은 교리, 그 외는 subclass_type(챔피언 원인·위저드 학파·주술사 혈통…). 파이터·몽크 없음.
      if (state.selectedClass) {
        const _cls = state.selectedClass;
        const _usesDeity = (typeof _classHasInlineDeity === 'function') && _classHasInlineDeity(_cls);
        // 신격 필드 노출 = 클래스가 신격 사용(클레릭/챔피언) OR 빌드에 신격 사용 효과 존재(영역 재주 등).
        //   성별화·신성원천은 여전히 클래스 게이트(_usesDeity)만 — 신격 효과가 있다고 성별화가 생기진 않음.
        const _showDeity = _usesDeity || ((typeof _buildUsesDeity === 'function') && _buildUsesDeity());
        const _d = (state.deity && typeof _getDeity === 'function') ? _getDeity(state.deity) : null;
        const _inv = state._invalidChoices || {};
        // 신격 (클레릭·챔피언, 또는 신격 사용 효과 보유 빌드)
        if (_showDeity) {
          html += _growthFieldHTML('🙏', '신격 Deity', _d ? (_d.name_ko || _d.name_en) : '', false,
            "openDeityPicker()", state.deity ? "clearDeity()" : null);
        }
        // 신성 원천 (클레릭 전용)
        if (_cls.deity_skill) {
          const _fLab = state.divineFont ? (state.divineFont === 'heal' ? '치유 (Heal)' : '해악 (Harm)') : '';
          html += _growthFieldHTML('💧', '신성 원천 Divine Font', _fLab, !!_inv.divineFont,
            "openDivineFontPicker()", state.divineFont ? "clearDivineFont()" : null);
        }
        // 서브클래스/정체성 — 클레릭=교리, 그 외=subclass_type(챔피언 원인 포함). 파이터·몽크(_scLabel=null)=미표시.
        if (_cls.deity_skill) {
          const _sub = state.selectedSubclass;
          html += _growthFieldHTML('📖', '교리 Doctrine', _sub ? (_sub.name_ko || _sub.name_en) : '', false,
            "openDoctrinePicker()", _sub ? "clearDoctrine()" : null);
        } else {
          const _scLabel = _classSubclassLabel(_cls);
          if (_scLabel) {
            const _csub = (state.selectedSubclass && state.selectedSubclass.class_id === _cls.id) ? state.selectedSubclass : null;
            html += _growthFieldHTML('🎭', _scLabel, _csub ? (_csub.name_ko || _csub.name_en) : '', false,
              "openDoctrinePicker()", _csub ? "clearDoctrine()" : null);
            // 서브클래스 하위선택(소서러 혈통 표본: 드라코닉 용 종류·원소·지니) — 선택한 혈통이 표본 보유 시 표본 선택을 이어서 노출.
            if (_csub && typeof BLOODLINE_DB !== 'undefined') {
              const _bl = BLOODLINE_DB[_csub.id];
              if (_bl && Array.isArray(_bl.exemplars) && _bl.exemplars.length && typeof _growthBloodlineExemplarHTML === 'function') {
                html += _growthBloodlineExemplarHTML(_csub.id, _bl);
              }
            }
          }
        }
        // 성별화 (클레릭·챔피언) — 신격이 옵션 제약(옵션 있을 때만, 신격 미선택 시엔 안내용으로 표시)
        if (_usesDeity) {
          const _sOpts = _d ? (_d.sanctification || []) : [];
          if (!_d || _sOpts.length) {
            const _sLab = state.sanctification ? (state.sanctification === 'holy' ? '신성 (Holy)' : '불경 (Unholy)') : '';
            html += _growthFieldHTML('✨', '성별화 Sanctification', _sLab, !!_inv.sanctification,
              "openSanctPicker()", state.sanctification ? "clearSanctification()" : null);
          }
        }
      }
      // 언어/후원자 전통은 각 모달에서 처리
    }

    // 능력치 증강·기술 증가는 위 기어 행으로 이관됨.

    // Ancestry Feat (혈통 선택 시에만)
    if (plan.ancestryFeat && state.selectedAncestry) {
      html += growthFeatSlotHTML(lv, 'ancestryFeat', '🧬', '혈통 재주 Ancestry Feat', 'ancestry', g.ancestryFeat);
      html += _growthFeatSlotChoicesHtml(lv, 'ancestryFeat', 'ancestry', g.ancestryFeat, gm);
    }

    // Class Feat (클래스 선택 시에만)
    if (plan.classFeat && state.selectedClass) {
      html += growthFeatSlotHTML(lv, 'classFeat', '⚔', '클래스 재주 Class Feat', 'class', g.classFeat);
      html += _growthFeatSlotChoicesHtml(lv, 'classFeat', 'class', g.classFeat, gm);
    }

    // General Feat
    if (plan.generalFeat) {
      html += growthFeatSlotHTML(lv, 'generalFeat', '🔧', '일반 재주 General Feat', 'general', g.generalFeat);
      html += _growthFeatSlotChoicesHtml(lv, 'generalFeat', 'general', g.generalFeat, gm);
    }

    // Skill Feat
    if (plan.skillFeat) {
      html += growthFeatSlotHTML(lv, 'skillFeat', '📚', '기술 재주 Skill Feat', 'skill', g.skillFeat);
      html += _growthFeatSlotChoicesHtml(lv, 'skillFeat', 'skill', g.skillFeat, gm);
    }

    // 주문은 주문 탭에서 준비(전 시전자 클레릭식, v0.299). 빌더 시그니처 카드(즉흥 전용)는 폐지.

    // 클래스/서브클래스 특성 = 레벨 하단에 아코디언으로(예시 레이아웃)
    // 특성 그룹 순서: 클래스 특성 → 혈통/종족 기반 특성(시야) → 배경 기반 특성.
    if (_coreGrants[lv]) {
      _ancestryFeatBoxes += _growthCoreGrantBoxes(_coreGrants[lv].anc, lv, gm);
      _featBoxes += _growthCoreGrantBoxes(_coreGrants[lv].other, lv, gm);
    }
    html += _growthCoreChoicesHtml(lv, gm);
    if (_featBoxes || _ancestryFeatBoxes || _bgFeatBoxes) html += `<div class="growth-feats-section">${_featBoxes}${_ancestryFeatBoxes}${_bgFeatBoxes}</div>`;   // 재주·특성이 요구하는 나머지 선택(무기 군·기술·영역 등) — 계산 코어가 목록을 낸다
  }

  container.innerHTML = html;

  // Also update the mobile growth panel
  const mobileContainer = document.getElementById('growth-plan-mobile');
  if (mobileContainer) mobileContainer.innerHTML = html;
  } catch(e) { console.error('renderGrowthPlan error:', e); container.innerHTML = '<div style="color:red;padding:8px;">성장 플랜 렌더링 오류: '+e.message+'</div>'; }
}

// 빌드슬롯 원형 아이콘: 선택된 아이템 이미지로 원을 채움(없으면 이모지 폴백)
function _slotCircle(scope, item, emoji) {
  return (typeof iconCircle === 'function') ? iconCircle(scope, item, emoji) : emoji;
}
// 성장 슬롯 카드 공용 골격 — growthSlotHTML/WithClear/FeatSlot이 공유(구: 골격 3벌 복붙).
//   o: {value, onclick, icon, label, bodyExtra?, trailing?}. filled/display는 여기서 파생.
function _growthSlotSkeleton(o) {
  const filled = o.value ? 'filled' : '';
  const display = o.value || '선택 안 됨';
  const trailing = o.trailing ? `\n    ${o.trailing}` : '';   // 비었을 때 공백줄 없이 — 기존 3함수 출력과 바이트 동일
  return `<div class="growth-slot ${filled}" onclick="${o.onclick}">
    <div class="growth-slot-icon">${o.icon}</div>
    <div class="growth-slot-body">
      <div class="growth-slot-label">${o.label}</div>
      <div class="growth-slot-value">${display}${o.valueGlyph || ''}</div>${o.bodyExtra || ''}
    </div>${trailing}
  </div>`;
}

function growthSlotHTML(lv, key, icon, label, value, onclickStr) {
  return _growthSlotSkeleton({ value, onclick: onclickStr, icon, label });
}

function growthSlotWithClearHTML(key, icon, label, value, onclickStr, clearAction) {
  const clearBtn = clearAction ? `<span class="spell-del" onclick="event.stopPropagation();${clearAction};" style="color:var(--red);font-size:14px;padding:0 4px;cursor:pointer;">✕</span>` : '';
  return _growthSlotSkeleton({ value, onclick: onclickStr, icon, label, trailing: clearBtn });
}

// Pathbuilder식 기어 원형(능력치 증강/기술 훈련/신격 기술). num=남은 개수(선택할수록 감소), filled=완료 시 체크(✓). sub=부가 캡션.
function _growthGearHTML(num, labelKo, labelEn, onclickStr, filled, sub) {
  const subHtml = sub ? `<span class="growth-gear-sub">${sub}</span>` : '';
  const inner = filled ? '✓' : num;   // 완료(남은 0)면 숫자 대신 체크
  return `<div class="growth-gear ${filled ? 'filled' : ''}" onclick="${onclickStr}">
    <div class="growth-gear-circle"><span class="growth-gear-num">${inner}</span></div>
    <div class="growth-gear-label">${labelKo}<span class="en">${labelEn}</span>${subHtml}</div>
  </div>`;
}

// 신격이 부여하는 기술(클레릭 신격 기술)의 한글명 — 신격이 결정(선택 아님).
function _deitySkillName() {
  if (!state.deity || typeof _getDeity !== 'function') return '';
  const d = _getDeity(state.deity); if (!d) return '';
  const id = d.skill; if (!id) return '';
  const sk = (typeof SKILLS !== 'undefined') ? SKILLS.find(s => s.id === id) : null;
  return d.skill_ko || (sk ? sk.name : id);
}

// 신격 기술은 신격이 자동으로 정하는 항목 — 「고르는 창」이 아니라 안내 + (신격 선택/변경) 버튼.
function openDeitySkillInfo() {
  const has = !!state.deity;
  const d = has && typeof _getDeity === 'function' ? _getDeity(state.deity) : null;
  const dName = d ? (d.name_ko || d.name_en || '') : '';
  const skName = _deitySkillName();
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-title').textContent = '신격 기술';
  const searchEl = document.getElementById('modal-search'); if (searchEl) searchEl.style.display = 'none';
  const fbar = document.getElementById('modal-filterbar'); if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm'); if (confirmBtn) confirmBtn.style.display = 'none';
  modalType = 'info';
  const body = has
    ? `<p>클레릭은 <b>신격이 정한 기술</b>에 자동으로 숙련됩니다 — 직접 고르는 항목이 아닙니다.</p>
       <p style="margin-top:10px;">신격 <b>${dName}</b>의 신격 기술: <b style="color:var(--accent);">${skName || '—'}</b></p>
       <p style="margin-top:10px;color:var(--text2);font-size:12px;">신격을 바꾸면 신격 기술도 함께 바뀝니다.</p>`
    : `<p>클레릭의 <b>신격 기술</b>은 선택한 <b>신격</b>이 결정합니다 — 직접 고르는 기술이 아닙니다.</p>
       <p style="margin-top:10px;">먼저 신격을 선택하면 그 신격이 정한 기술에 자동으로 숙련됩니다.</p>`;
  const btnLabel = has ? '신격 변경' : '신격 선택';
  const html = `<div style="padding:16px;font-size:13px;line-height:1.75;">${body}
    <button onclick="closeModal();openDeityPicker();" style="margin-top:14px;width:100%;padding:10px;background:var(--accent);color:#fff;border:none;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;">${btnLabel}</button></div>`;
  if (window.innerWidth <= 900) {
    document.getElementById('modal-options').innerHTML = html;
    const listEl = document.querySelector('#modal-overlay .modal-list'); if (listEl) listEl.style.display = '';
    const detail = document.getElementById('modal-detail'); if (detail) detail.innerHTML = '';
  } else {
    const listEl = document.querySelector('#modal-overlay .modal-list'); if (listEl) listEl.style.display = 'none';
    const detail = document.getElementById('modal-detail'); if (detail) detail.innerHTML = html;
  }
  const footer = document.querySelector('#modal-overlay .modal-footer'); if (footer) footer.innerHTML = '<button class="btn btn-cancel" onclick="closeModal()">닫기</button>';
}
// Pathbuilder식 선택박스(신격/신성원천/교리/성별화) — 유산·재주 슬롯과 동일 골격 공유(원칙#1:
//   레이블을 박스 안(growth-slot-label)에 넣고 마진도 통일 → 헤더가 박스 밖에 뜨거나 아래 슬롯과 붙던 문제 해소).
//   warn=선행조건 불일치는 재주 슬롯과 동일하게 값 아래 주황 주석으로 표시.
function _growthFieldHTML(icon, label, value, warn, onclickStr, clearAction) {
  const clr = clearAction ? `<span class="spell-del" onclick="event.stopPropagation();${clearAction};" style="color:var(--red);font-size:14px;padding:0 4px;cursor:pointer;">✕</span>` : '';
  const warnNote = warn ? '<div style="color:#ff9800;font-size:10px;margin-top:2px;">⚠ 선행조건 불일치</div>' : '';
  return _growthSlotSkeleton({ value, onclick: onclickStr, icon, label, bodyExtra: warnNote, trailing: clr });
}

function growthFeatSlotHTML(lv, key, icon, label, featType, value) {
  // filled/display는 _growthSlotSkeleton이 파생.
  // 채워진 슬롯 클릭 = 클래스/배경과 동일하게 선택 모달 재오픈(목록 + 현재 재주 하이라이트).
  // (구: showInfo 정보 팝업만 떠서 목록/교체가 불가했음 — 사용자 요청으로 통일)
  const clickAction = `growthPickFeat(${lv},'${key}','${featType}')`;
  // 선택된 재주 아이콘으로 원 교체
  const _fd = value && typeof getFeat === 'function' ? (getFeat(value) || getFeat(value.split(' (')[0].trim())) : null;
  const circleIco = value ? _slotCircle('feat', _fd || { name: value }, icon) : icon;
  // 선택된 재주의 전제조건 미달 체크
  let prereqWarn = '';
  if (value && typeof _hasFeatPrereqIssue === 'function') {
    try {
      if (_hasFeatPrereqIssue({name: value})) prereqWarn = '<div style="color:#ff9800;font-size:10px;margin-top:2px;">⚠ 선행 조건 미충족</div>';
    } catch(e) { console.warn('prereq check error:', e); }
  }
  // 지식 슬롯 초과 안내 (부여 지식이 2칸을 넘겨 아직 미적용) — 해당 재주 인스턴스로 조회
  let loreWarn = '';
  if (value && typeof loreSlotFullForFeat === 'function') {
    try {
      const _fobj = (state.feats[featType] || []).find(f => f && f.level === lv &&
        ((typeof featSlug === 'function') ? featSlug(f) === featSlug(value) : f.name === value));
      if (_fobj && loreSlotFullForFeat(_fobj)) loreWarn = '<div style="color:#ff9800;font-size:10px;margin-top:2px;">⚠ 지식 슬롯 가득 참 — 다른 지식 제거 시 적용</div>';
    } catch(e) {}
  }
  const trailing = value ? '<span class="spell-del" onclick="event.stopPropagation();growthClearFeat('+lv+',\''+key+'\',\''+featType+'\');" style="color:var(--red);font-size:14px;padding:0 4px;cursor:pointer;">✕</span>' : '';
  // 채워진 재주의 행동 비용 글리프(돌진=2행동 등) — 이름 옆에. 데이터 파생(featCostGlyph).
  const _costGlyph = (value && typeof featCostGlyph === 'function')
    ? featCostGlyph(_fd, (_fd && _fd.id) || (typeof featSlug === 'function' ? featSlug(value) : null)) : '';
  return _growthSlotSkeleton({ value, onclick: clickAction, icon: circleIco, label, bodyExtra: prereqWarn + loreWarn, trailing, valueGlyph: _costGlyph });
}

// Growth Plan: pick a feat via the existing modal system
let growthPendingLevel = null;
let growthPendingKey = null;
let growthPendingFeatType = null;

function growthPickFeat(lv, key, featType) {
  growthPendingLevel = lv;
  growthPendingKey = key;
  growthPendingFeatType = featType;
  openModal('feat', featType);
}

function growthClearFeat(lv, key, featType) {
  if (!state.growth[lv]) return;
  const oldName = state.growth[lv][key];
  if (oldName) {
    const arr = state.feats[featType];
    if (arr) {
      // 매칭은 slug 기준 — growth 저장명/재주명이 개명돼도 견고(featSlug가 양쪽 해소).
      const _os = (typeof featSlug === 'function') ? featSlug(oldName) : oldName;
      const idx = arr.findIndex(f => ((typeof featSlug === 'function') ? featSlug(f) : f.name) === _os && f.level === lv);
      if (idx >= 0) {
        // 부여 효과(기술숙련·숙련도·지식 등) 정리는 출처 기반 — splice 후 recalcAll이 미수집/재적용하며
        //   applyFeatEffects의 clear+rebuild(prevRank 복원)·assignLoreSlots가 자동 정리한다.
        //   ⚠ 이름·값 기반 수동 정리(if 숙련===2 then 0) 금지: base·타 출처 동일 부여를 오삭제.
        arr.splice(idx, 1);
      }
    }
    // 선천 주문 + 집중 주문 제거 (출처 slug 기준 공용 정본)
    removeSpellsBySource(oldName);
    // 재주로 부여된 무기 제거 (grant_weapon)
    const _fEN = oldName?.match(/\(([^)]+)\)$/)?.[1] || '';
    if (_fEN) {
      state.weapons = state.weapons.filter(w => w._fromFeat !== _fEN);
    }
  }
  delete state.growth[lv][key];
  // cantrip_slots 재주를 제거한 경우 초과 캔트립 정리
  if (state.growth[lv]?.spells?.cantrip) {
    const cid = state.selectedClass?.id;
    const base = getNewSpellSlotsAtLevel(cid, lv);
    const baseCantrip = base?.cantrip || 0;
    const bonus = _getCantripBonusAtLevel(lv);
    const maxCantrip = baseCantrip + bonus;
    const arr = state.growth[lv].spells.cantrip;
    if (arr.length > maxCantrip) {
      // 초과분 삭제 + state.spells.cantrip에서도 제거
      const removed = arr.splice(maxCantrip);
      removed.forEach(name => {
        if (name && state.spells?.cantrip) {
          const idx = state.spells.cantrip.findIndex(c => c?.name === name);
          if (idx >= 0) state.spells.cantrip.splice(idx, 1);
        }
      });
    }
  }
  // 선행 연쇄 제거 + 선천 주문 정리
  if (typeof cascadeRemoveFeats === 'function') cascadeRemoveFeats();
  recalcAll();
  renderGrowthPlan();
  renderFeats();
  save();
}

function getAvailableSkillsForTraining(slotIndex, trainArr) {
  // Returns skill ids not yet selected in other training slots and not already trained
  const usedIds = (trainArr || []).filter((v, i) => v && i !== slotIndex);
  return SKILLS.filter(sk => {
    if (usedIds.includes(sk.id)) return false;
    // Check if already trained by class fixed skills (prof >= 2) but allow if it's the current slot's value
    const el = document.getElementById('sk-prof-' + sk.id);
    const rank = parseInt(el?.value || 0);
    // If skill is trained and it's not because of this training slot, skip
    if (rank >= 2) {
      const trainArrCurrent = (state.growth[1] || {}).skillTraining || [];
      if (trainArrCurrent[slotIndex] === sk.id) return true; // allow re-selecting current
      if (trainArrCurrent.includes(sk.id)) return true; // allow if trained by this system
      return false; // already trained by class/other means
    }
    return true;
  }).map(sk => sk.id);
}

function getSkillRankLabel(skillId) {
  const el = document.getElementById('sk-prof-' + skillId);
  const rank = parseInt(el?.value || 0);
  const labels = {0:'미숙련', 2:'숙련', 4:'전문가', 6:'달인', 8:'전설'};
  return labels[rank] || '미숙련';
}

// 출처(source) 기반: 핸들러는 state.growth만 갱신하고 recalcAll에 재파생을 위임한다.
//   (과거의 값기반 sk-prof revert는 다중출처 오삭제/유령 버그의 원인 — cs_calc.js applyGrowthSkills 참조)
function growthSkillTrainingChanged(slotIndex, value) {
  if (!state.growth[1]) state.growth[1] = {};
  if (!state.growth[1].skillTraining) state.growth[1].skillTraining = [];
  state.growth[1].skillTraining[slotIndex] = value || null;
  recalcAll();   // clearGrowthSkills → 재파생 → applyGrowthSkills. renderGrowthPlan/save는 recalcAll 내부.
}

function growthSkillIncreaseChanged(lv, value) {
  if (!state.growth[lv]) state.growth[lv] = {};
  state.growth[lv].skillIncrease = value || null;
  recalcAll();   // 값기반 -2 revert 제거 — applyGrowthSkills가 prevRank로 정확 복원.
}

// Skill Training modal pick (growth plan)
let _skillPickMode = null; // 'training' or 'increase'
let _skillPickSlotIndex = null;
let _skillPickLevel = null;

function growthPickSkillTraining(slotIndex) {
  _skillPickMode = 'training';
  _skillPickSlotIndex = slotIndex;
  _skillPickLevel = 1;
  const trainArr = state.growth[1]?.skillTraining || [];
  const available = getAvailableSkillsForTraining(slotIndex, trainArr);
  openSkillPickModal('추가 기술 숙련 선택', available);
}

function growthClearSkillTraining(slotIndex) {
  growthSkillTrainingChanged(slotIndex, '');
}

// 택1 클래스 스킬 피커(파이터 곡예/운동 등) — 제한 풀(choice_skill_groups[gi]) 중 1개 선택.
function growthPickClassSkill(gi) {
  const cls = state.selectedClass; if (!cls) return;
  const grp = (cls.choice_skill_groups || [])[gi]; if (!grp || !grp.length) return;
  const cur = (state.classSkillChoices || [])[gi] || '';
  _openChoicePicker({
    title: '클래스 스킬 선택',
    modalType: 'class-skill-pick',
    hint: '이 클래스가 훈련시키는 기술을 하나 고르세요(택1).',
    options: grp.map(id => {
      const sk = (typeof SKILLS !== 'undefined') ? SKILLS.find(s => s.id === id) : null;
      return { id, name: sk ? sk.name : id, nameEn: sk ? sk.en : '' };
    }),
    current: cur,
    onSelect: (id) => {
      if (!state.classSkillChoices) state.classSkillChoices = [];
      state.classSkillChoices[gi] = id;
      closeModal();
      recalcAll();
      renderGrowthPlan();
      if (typeof save === 'function') save();
    },
  });
}
function growthClearClassSkill(gi) {
  if (state.classSkillChoices && state.classSkillChoices[gi]) {
    state.classSkillChoices[gi] = null;
    recalcAll(); renderGrowthPlan();
    if (typeof save === 'function') save();
  }
}

function growthClearAllSkillTraining() {
  const trainArr = state.growth[1]?.skillTraining || [];
  for (let i = trainArr.length - 1; i >= 0; i--) {
    if (trainArr[i]) growthSkillTrainingChanged(i, '');
  }
}

function growthPickSkillTrainingMulti() {
  const numSlots = state.trainableSkillSlots || 0;
  if (!state.growth[1]) state.growth[1] = {};
  if (!state.growth[1].skillTraining) state.growth[1].skillTraining = [];
  const trainArr = state.growth[1].skillTraining;
  const alreadySelected = trainArr.filter(v => v);

  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-title').textContent = `남은 기술 선택: ${Math.max(0, numSlots - alreadySelected.length)}`;
  const searchEl = document.getElementById('modal-search');
  if (searchEl) { searchEl.style.display = 'none'; searchEl.value = ''; }
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) { confirmBtn.style.display = ''; confirmBtn.textContent = '완료'; }
  modalType = 'skill-multi';
  modalSelected = null;

  const container = document.getElementById('modal-options');
  const detail = document.getElementById('modal-detail');
  container.innerHTML = '';
  if (detail) detail.innerHTML = `<div class="modal-detail-empty">훈련할 기술을 선택하세요.<br>이미 다른 곳에서 훈련된 기술은 선택할 수 없습니다.</div>`;

  const available = getAvailableSkillsForTraining(-1, []);

  SKILLS.forEach(sk => {
    const isAvail = available.includes(sk.id);
    const isSelected = alreadySelected.includes(sk.id);
    const isFull = alreadySelected.length >= numSlots && !isSelected;
    const locked = !isAvail && !isSelected;   // 다른 출처로 이미 훈련됨(선택 불가)
    const p = _skillRowParts(sk);
    const row = document.createElement('div');
    row.className = 'skrow' + (isSelected ? ' selected' : '') + (locked ? ' trained' : '')
      + ((isFull && !isSelected && !locked) ? ' disabled' : '');
    row.innerHTML = `
      <div class="skrow-name">${sk.name} <span class="en">${sk.en}</span> <span class="skrow-total">${fmtBonus(p.total)}</span></div>
      <div class="skrow-teml">${_skillTemlHtml(p.rank)}</div>
      <div class="skrow-cols">
        <div class="skcol"><span class="skcol-h">${ATTR_KO[sk.attr]}</span><span class="skcol-v">${fmtBonus(p.attrMod)}</span></div>
        <div class="skcol"><span class="skcol-h">숙련</span><span class="skcol-v">${p.prof}</span></div>
        <div class="skcol"><span class="skcol-h">장비</span><span class="skcol-v">${p.item}</span></div>
      </div>`;

    if (!locked && !isFull) {
      row.onclick = () => {
        if (isSelected) {
          const idx = trainArr.indexOf(sk.id);
          if (idx >= 0) growthSkillTrainingChanged(idx, '');
        } else {
          let emptyIdx = trainArr.findIndex(v => !v);
          if (emptyIdx < 0) emptyIdx = trainArr.length;
          growthSkillTrainingChanged(emptyIdx, sk.id);
        }
        growthPickSkillTrainingMulti(); // Re-render modal
      };
    }
    container.appendChild(row);
  });

  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) listEl.style.display = '';
}

// ── Pathbuilder식 기술 행 헬퍼 (v0.262~) ──
// 현재 숙련 등급(0/2/4/6/8) → TEML 배지 4개(현재 등급 하나만 강조)
function _skillTemlHtml(rank) {
  const map = { 2: 't', 4: 'e', 6: 'm', 8: 'l' };
  return ['t', 'e', 'm', 'l'].map(c => `<span class="teml ${c} ${map[rank] === c ? 'on' : ''}">${c.toUpperCase()}</span>`).join('');
}
// 기술 계산 구성요소(능력치 수정치·숙련 보너스·장비·합계) — recalcSkill과 동일 식(getMod+rankBonus) 재사용
function _skillRowParts(sk) {
  const rank = (typeof getSkillRank === 'function') ? getSkillRank(sk.id) : 0;
  const lv = (typeof getLevel === 'function') ? getLevel() : 1;
  const attrMod = (typeof getMod === 'function') ? getMod(sk.attr) : 0;
  const prof = (typeof rankBonus === 'function') ? rankBonus(rank, lv) : 0;
  const item = 0;   // 기술 장비 보너스는 현재 모델에서 별도 추적 안 함
  return { rank, attrMod, prof, item, total: attrMod + prof + item };
}

// 기술 증가 선택 — 기술 훈련 멀티 모달(growthPickSkillTrainingMulti)과 동일한 리치 레이아웃(TEML·능력치·숙련·장비)을 재사용.
//   전체 기술을 다 보여주되, 이 레벨에서 못 올리는 기술(미숙련이거나 레벨 관문 초과)은 목록에서 빼지 않고 딤(.disabled)한다.
//   레벨 관문 강제는 계산(applyGrowthSkills)이 담당(원칙#1: skillIncreaseRankCap 공용). 여긴 표시·클릭 게이팅.
function growthPickSkillIncrease(lv) {
  if (!state.growth[lv]) state.growth[lv] = {};
  const current = state.growth[lv].skillIncrease || null;
  const cap = (typeof skillIncreaseRankCap === 'function') ? skillIncreaseRankCap(lv) : 8;

  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-title').textContent = `기술 증가 — 레벨 ${lv}`;
  const searchEl = document.getElementById('modal-search');
  if (searchEl) { searchEl.style.display = 'none'; searchEl.value = ''; }
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  const confirmBtn = document.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) { confirmBtn.style.display = ''; confirmBtn.textContent = '완료'; }
  modalType = 'skill-multi';   // 완료 버튼=닫기(confirmModal 공용). 검색 숨김이라 타입 재사용 안전.
  modalSelected = null;

  const container = document.getElementById('modal-options');
  const detail = document.getElementById('modal-detail');
  container.innerHTML = '';
  if (detail) detail.innerHTML = `<div class="modal-detail-empty">올릴 기술을 선택하세요.<br>회색 기술은 이 레벨에서 올릴 수 없습니다(미숙련이거나 레벨 관문 초과).<br><span style="font-size:11px;">전문가는 언제나·달인은 7레벨·전설은 15레벨 이상부터.</span></div>`;

  SKILLS.forEach(sk => {
    const p = _skillRowParts(sk);
    const cur = (typeof getSkillRank === 'function') ? getSkillRank(sk.id) : 0;
    const isCurrent = sk.id === current;
    const eligible = cur >= 2 && cur < cap;       // 트레인드~관문 미만이면 올릴 수 있음
    const clickable = isCurrent || eligible;      // 현재 선택은 결과값이 관문에 닿아도 해제 가능하도록 항상 허용
    const row = document.createElement('div');
    row.className = 'skrow' + (isCurrent ? ' selected' : '') + (!clickable ? ' disabled' : '');
    row.innerHTML = `
      <div class="skrow-name">${sk.name} <span class="en">${sk.en}</span> <span class="skrow-total">${fmtBonus(p.total)}</span></div>
      <div class="skrow-teml">${_skillTemlHtml(p.rank)}</div>
      <div class="skrow-cols">
        <div class="skcol"><span class="skcol-h">${ATTR_KO[sk.attr]}</span><span class="skcol-v">${fmtBonus(p.attrMod)}</span></div>
        <div class="skcol"><span class="skcol-h">숙련</span><span class="skcol-v">${p.prof}</span></div>
        <div class="skcol"><span class="skcol-h">장비</span><span class="skcol-v">${p.item}</span></div>
      </div>`;
    if (clickable) {
      row.onclick = () => {
        growthSkillIncreaseChanged(lv, isCurrent ? '' : sk.id);   // 현재=해제 / 그 외=선택·교체
        growthPickSkillIncrease(lv);   // 재렌더(등급 상승·선택 반영)
      };
    }
    container.appendChild(row);
  });

  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) listEl.style.display = '';
}

function growthClearSkillIncrease(lv) {
  growthSkillIncreaseChanged(lv, '');
}

// 기술 증가/훈련 선택 — 신격·교리·성별화 등과 동일한 선택 피커(_openChoicePicker)로 통일(원칙#1):
//   현재 선택 하이라이트 + 우측 상세(현재 숙련도→상승 결과) + 「선택 확정」.
//   (구현 전: placeholder·검색 oninput이 직전 신격 모달 잔재로 깨지고, 우측 상세가 영구 공백이었음.)
const _RANK_KO = { 0: '미숙련', 2: '숙련', 4: '전문가', 6: '달인', 8: '전설' };
function openSkillPickModal(title, availableIds) {
  const isInc = _skillPickMode === 'increase';
  const lv = _skillPickLevel;
  const current = isInc
    ? ((state.growth[lv] && state.growth[lv].skillIncrease) || null)
    : ((((state.growth[1] && state.growth[1].skillTraining) || [])[_skillPickSlotIndex]) || null);
  const options = SKILLS.filter(sk => availableIds.includes(sk.id)).map(sk => {
    const cur = parseInt((document.getElementById('sk-prof-' + sk.id) || {}).value || 0);
    const curLab = _RANK_KO[cur] || '미숙련';
    let desc;
    if (!isInc) {
      desc = '이 기술에 <b>훈련됨(Trained)</b> 숙련을 얻습니다.';
    } else if (sk.id === current) {
      // 이미 이 레벨의 기술 증가 대상 — 표시 숙련도는 이 증가가 반영된 결과값이라 상승 화살표 대신 결과만 표기.
      desc = `이 레벨의 기술 증가로 선택된 기술입니다 — 현재 <b style="color:var(--accent);">${curLab}</b>.`;
    } else if (cur >= 8) {
      desc = '이미 <b>전설(Legendary)</b>이라 더 올릴 수 없습니다.';
    } else {
      const nr = Math.min(cur + 2, 8);
      desc = `현재 <b>${curLab}</b>에서 <b style="color:var(--accent);">${_RANK_KO[nr]}</b>(으)로 한 단계 오릅니다.`;
    }
    return { id: sk.id, name: sk.name, nameEn: sk.en, desc, tag: curLab };
  });
  _openChoicePicker({
    title,
    modalType: 'skill-pick',
    hint: isInc
      ? '기술을 선택하면 상승 결과가 표시됩니다.<br><span style="font-size:11px;color:var(--text2);">기술 증가는 한 단계씩 올리며, <b>전문가</b>는 언제나·<b>달인</b>은 7레벨·<b>전설</b>은 15레벨 이상부터 가능합니다.</span>'
      : '기술을 선택하면 설명이 표시됩니다.',
    options,
    current,
    onSelect: (id) => {
      if (_skillPickMode === 'training') growthSkillTrainingChanged(_skillPickSlotIndex, id);
      else if (_skillPickMode === 'increase') growthSkillIncreaseChanged(lv, id);
      closeModal();
    },
  });
}

// ═══════════════════════════════════════════════
//  GROWTH PLAN — SPELL REPERTOIRE (spontaneous casters)
// ═══════════════════════════════════════════════

// 확장/축소 상태 (세션 중 유지, 저장 안 함)
if (typeof _growthSpellExpanded === 'undefined') var _growthSpellExpanded = {};

// 해당 레벨에서 새로 얻는 주문 슬롯 계산
function getNewSpellSlotsAtLevel(classId, lv) {
  if (typeof CLASS_SPELL_TABLE === 'undefined' || !CLASS_SPELL_TABLE[classId]) return null;
  const cur = CLASS_SPELL_TABLE[classId][Math.min(lv,20)];
  if (!cur) return null;
  const prev = lv > 1 ? CLASS_SPELL_TABLE[classId][Math.min(lv-1,20)] : null;
  const result = {};
  let total = 0;
  // 캔트립 (1레벨에만)
  if (lv === 1 && cur.cantrips > 0) {
    result.cantrip = cur.cantrips;
    total += cur.cantrips;
  }
  // 랭크별 슬롯 증분
  for (let r = 1; r <= 10; r++) {
    const c = cur.slots[r-1] || 0;
    const p = prev ? (prev.slots[r-1] || 0) : 0;
    const diff = c - p;
    if (diff > 0) { result['rank'+r] = diff; total += diff; }
  }
  return total > 0 ? result : null;
}

// _auto known 주문 중 이 레벨에 부여되는 것 (뮤즈 등)
function getAutoKnownAtLevel(lv) {
  const result = [];
  const cid = state.selectedClass?.id;
  const sid = state.selectedSubclass?.id;
  // id(slug) 우선 해소 → 현재 카탈로그 이름으로 표시(이름 드리프트 무해)
  const _reso = (s, extra) => {
    const sp = _resolveSpellRef(s);   // 공용 정본(id→name_ko→name_en)
    return Object.assign({id: sp?.id || s.id || null, name: sp ? (sp.name_ko || sp.name_en) : s.name_ko}, extra);
  };
  if (typeof CLASS_AUTO_SPELLS !== 'undefined' && cid && CLASS_AUTO_SPELLS[cid]) {
    CLASS_AUTO_SPELLS[cid].forEach(s => {
      if (s.lv === lv && s.type === 'known') result.push(_reso(s, {rank: s.rank || 1}));
    });
  }
  if (sid && getSubclassAutoSpells(SUBCLASS_DB.find(s => s.id === sid)).length > 0) {
    getSubclassAutoSpells(SUBCLASS_DB.find(s => s.id === sid)).forEach(s => {
      if (s.lv === lv && s.type === 'known') result.push(_reso(s, {rank: s.rank || 1}));
    });
  }
  // cantrip 자동 부여
  if (typeof CLASS_AUTO_SPELLS !== 'undefined' && cid && CLASS_AUTO_SPELLS[cid]) {
    CLASS_AUTO_SPELLS[cid].forEach(s => {
      if (s.lv === lv && s.type === 'cantrip') result.push(_reso(s, {rank: 0, isCantrip: true}));
    });
  }
  if (sid && getSubclassAutoSpells(SUBCLASS_DB.find(s => s.id === sid)).length > 0) {
    getSubclassAutoSpells(SUBCLASS_DB.find(s => s.id === sid)).forEach(s => {
      if (s.lv === lv && s.type === 'cantrip') result.push(_reso(s, {rank: 0, isCantrip: true}));
    });
  }
  return result;
}

// 해당 레벨에 배운 재주의 cantrip_slots 보너스 합산
function _getCantripBonusAtLevel(lv) {
  const g = state.growth[lv] || {};
  let bonus = 0;
  // 모든 재주 슬롯 확인
  ['classFeat','classFeat2','generalFeat','skillFeat','ancestryFeat','archFeat'].forEach(key => {
    const featName = g[key];
    if (!featName) return;
    const en = typeof _extractEnName === 'function' ? _extractEnName(featName) : '';
    if (!en || typeof _getFeatEffectsDef !== 'function') return;
    const def = _getFeatEffectsDef(en);
    if (!def || !def.effects) return;
    def.effects.forEach(eff => {
      if (eff.type === 'cantrip_slots') bonus += (eff.value || 0);
    });
  });
  return bonus;
}

// 성장 주문 카드 HTML
function growthSpellCardHTML(lv) {
  const cid = state.selectedClass?.id;
  if (!cid) return '';
  const newSlots = getNewSpellSlotsAtLevel(cid, lv);

  // cantrip_slots 보너스 확인 (이 레벨에 해당 재주를 배운 경우)
  const cantripBonus = _getCantripBonusAtLevel(lv);
  if (!newSlots && cantripBonus <= 0) return '';
  const slots = newSlots || {};
  if (cantripBonus > 0) {
    slots.cantrip = (slots.cantrip || 0) + cantripBonus;
  }
  // newSlots → slots로 이하 참조 교체를 위해 변수 재할당
  const _newSlots = slots;

  const g = state.growth[lv] || {};
  const gs = g.spells || {};
  const autoKnown = getAutoKnownAtLevel(lv);

  // 자동 부여 주문이 차지하는 슬롯 계산
  const autoByKey = {};
  autoKnown.forEach(a => {
    const key = a.isCantrip ? 'cantrip' : 'rank' + a.rank;
    if (!autoByKey[key]) autoByKey[key] = [];
    autoByKey[key].push(a.name);
  });

  let totalNew = 0, totalFilled = 0;
  const slotKeys = [];

  // 각 키별 사용자 선택 가능 수 계산 (자동 부여 주문은 보너스 — 슬롯 차감 안 함)
  Object.keys(_newSlots).forEach(key => {
    const count = _newSlots[key];
    const autoCount = (autoByKey[key] || []).length;
    const userCount = count; // 자동 부여는 보너스이므로 슬롯 차감 없음
    const userFilled = (gs[key] || []).filter(n => n).length;
    slotKeys.push({key, total: count + autoCount, autoCount, autoNames: autoByKey[key] || [], userCount, userFilled});
    totalNew += userCount;
    totalFilled += Math.min(userFilled, userCount);
  });

  if (totalNew === 0 && slotKeys.every(s => s.autoCount === 0)) return '';

  const allFilled = totalFilled >= totalNew;
  const expanded = !!_growthSpellExpanded[lv];

  // 요약 라인
  let summary = [];
  slotKeys.forEach(s => {
    const label = s.key === 'cantrip' ? '캔트립' : s.key.replace('rank','') + '랭크';
    const filled = s.autoCount + Math.min(s.userFilled, s.userCount);
    summary.push(`${label} ${filled}/${s.total}`);
  });

  let html = `<div class="growth-slot ${allFilled ? 'filled' : ''}" onclick="toggleGrowthSpellExpand(${lv})" style="flex-wrap:wrap;">
    <div class="growth-slot-icon">🎵</div>
    <div class="growth-slot-body">
      <div class="growth-slot-label">주문 레퍼토리 Spell Repertoire</div>
      <div class="growth-slot-value">${summary.join(', ')}</div>
    </div>
    ${totalFilled > 0 ? '<span class="spell-del" onclick="event.stopPropagation();growthClearSpells('+lv+');" style="color:var(--red);font-size:14px;padding:0 4px;cursor:pointer;">✕</span>' : ''}
    ${!allFilled && totalNew > 0 ? '<div class="growth-slot-badge">'+(totalNew - totalFilled)+'</div>' : ''}
  </div>`;

  // 인라인 확장
  if (expanded) {
    html += '<div class="growth-spell-detail" style="margin-left:32px;margin-bottom:8px;">';
    slotKeys.forEach(s => {
      const label = s.key === 'cantrip' ? '캔트립' : s.key.replace('rank','') + '랭크 주문';
      html += `<div style="font-size:10px;color:var(--accent);margin:6px 0 2px;font-weight:600;">${label} (${s.total}개)</div>`;
      // 자동 부여 슬롯
      s.autoNames.forEach(name => {
        html += `<div class="growth-spell-slot" style="display:flex;align-items:center;gap:6px;padding:3px 6px;border-left:3px solid var(--accent);background:rgba(100,160,255,0.06);margin:2px 0;border-radius:4px;font-size:12px;">
          <span style="flex:1;">${name}</span>
          <span style="font-size:9px;color:var(--accent);">자동 부여</span>
        </div>`;
      });
      // 사용자 선택 슬롯
      for (let i = 0; i < s.userCount; i++) {
        const stored = (gs[s.key] || [])[i] || null;
        const name = stored ? spellDisplay(stored) : null; // slug → 표시명
        const rank = s.key === 'cantrip' ? 0 : parseInt(s.key.replace('rank',''));
        if (name) {
          html += `<div class="growth-spell-slot" style="display:flex;align-items:center;gap:6px;padding:3px 6px;background:var(--bg2);margin:2px 0;border-radius:4px;font-size:12px;cursor:pointer;" onclick="event.stopPropagation();showInfo('spell','${String(stored).replace(/'/g,"\\'")}')">
            <span style="flex:1;">${name}</span>
            <span class="spell-del" onclick="event.stopPropagation();growthRemoveSpell(${lv},'${s.key}',${i});" style="color:var(--red);font-size:12px;cursor:pointer;">✕</span>
          </div>`;
        } else {
          html += `<div class="growth-spell-slot" style="display:flex;align-items:center;gap:6px;padding:3px 6px;background:var(--bg2);margin:2px 0;border-radius:4px;font-size:12px;cursor:pointer;opacity:0.6;" onclick="event.stopPropagation();openGrowthSpellPicker(${lv},'${s.key}',${i},${rank})">
            <span style="flex:1;color:var(--text2);">선택 안 됨</span>
          </div>`;
        }
      }
    });
    html += '</div>';
  }

  return html;
}

function toggleGrowthSpellExpand(lv) {
  _growthSpellExpanded[lv] = !_growthSpellExpanded[lv];
  renderGrowthPlan();
}

// 시그니처 주문 카드 — 3레벨에 전체, 이후 새 랭크 얻는 레벨에만 표시
function growthSignatureCardHTML(lv) {
  const cid = state.selectedClass?.id;
  if (!cid || typeof CLASS_SPELL_TABLE === 'undefined' || !CLASS_SPELL_TABLE[cid]) return '';

  const curData = CLASS_SPELL_TABLE[cid][Math.min(lv,20)];
  if (!curData) return '';

  // 이 레벨에서 접근 가능한 랭크 목록
  const accessibleRanks = [];
  for (let r = 1; r <= 10; r++) {
    if ((curData.slots[r-1] || 0) > 0) accessibleRanks.push(r);
  }
  if (accessibleRanks.length === 0) return '';

  // 3레벨에 전체 표시, 이후에는 새 랭크가 생기는 레벨에만 표시
  if (lv > 3) {
    const prevData = CLASS_SPELL_TABLE[cid][Math.min(lv-1,20)];
    if (!prevData) return '';
    const hasNewRank = accessibleRanks.some(r => (prevData.slots[r-1] || 0) === 0);
    if (!hasNewRank) return '';
  }

  // 현재 알고 있는 주문 목록 (growth + auto)
  const knownByRank = {};
  // auto known
  const allAutoKnown = [];
  for (let l = 1; l <= lv; l++) {
    getAutoKnownAtLevel(l).forEach(a => {
      if (!a.isCantrip) allAutoKnown.push(a);
    });
  }
  allAutoKnown.forEach(a => {
    const sl = spellSlug(a.name); // knownByRank는 slug 보관
    if (!knownByRank[a.rank]) knownByRank[a.rank] = [];
    if (!knownByRank[a.rank].includes(sl)) knownByRank[a.rank].push(sl);
  });
  // growth known (이미 slug 저장)
  for (let l = 1; l <= lv; l++) {
    const gs = state.growth[l]?.spells;
    if (!gs) continue;
    for (let r = 1; r <= 10; r++) {
      const arr = gs['rank'+r];
      if (!arr) continue;
      arr.forEach(nm => {
        if (!nm) return;
        const sl = spellSlug(nm);
        if (!knownByRank[r]) knownByRank[r] = [];
        if (!knownByRank[r].includes(sl)) knownByRank[r].push(sl);
      });
    }
  }

  const sigs = state.signatureSpells || {};
  const totalRanks = accessibleRanks.length;
  const filledCount = accessibleRanks.filter(r => sigs[r]).length;
  const allFilled = filledCount >= totalRanks;

  let html = `<div class="growth-slot ${allFilled ? 'filled' : ''}" style="flex-wrap:wrap;cursor:default;">
    <div class="growth-slot-icon">★</div>
    <div class="growth-slot-body">
      <div class="growth-slot-label">시그니처 주문 Signature Spells</div>
      <div class="growth-slot-value">${filledCount}/${totalRanks} 랭크 지정</div>
    </div>
    ${!allFilled ? `<div class="growth-slot-badge">${totalRanks - filledCount}</div>` : ''}
  </div>`;

  // 항상 펼쳐서 표시 (랭크별 드롭다운)
  html += '<div style="margin-left:32px;margin-bottom:8px;">';
  accessibleRanks.forEach(r => {
    const spells = knownByRank[r] || [];
    const curSig = sigs[r] || '';
    html += `<div style="display:flex;align-items:center;gap:6px;margin:3px 0;font-size:12px;">
      <span style="min-width:50px;color:var(--accent);font-weight:600;">${r}랭크</span>
      <select onchange="setSignatureSpell(${r},this.value)" style="flex:1;font-size:12px;background:var(--bg2);color:var(--text1);border:1px solid var(--border);border-radius:4px;padding:2px 4px;">
        <option value="">— 선택 안 됨 —</option>
        ${spells.map(sl => `<option value="${String(sl).replace(/"/g,'&quot;')}"${curSig===sl?' selected':''}>${spellDisplay(sl)}</option>`).join('')}
      </select>
    </div>`;
  });
  html += '</div>';

  return html;
}

function setSignatureSpell(rank, spellName) {
  if (!state.signatureSpells) state.signatureSpells = {};
  if (spellName) {
    state.signatureSpells[rank] = (typeof spellSlug === 'function') ? spellSlug(spellName) : spellName; // slug 저장
  } else {
    delete state.signatureSpells[rank];
  }
  renderSpells();
  save();
}

// 성장 주문 선택 모달
let _growthSpellPending = null;

function openGrowthSpellPicker(lv, slotKey, slotIdx, rank) {
  _growthSpellPending = {lv, slotKey, slotIdx, rank};
  const isCantrip = slotKey === 'cantrip';
  // 주문 모달 열기 (spell 타입)
  _spellSlotPending = null; // 일반 슬롯 선택과 충돌 방지
  openModal('spell', isCantrip ? 'cantrip' : 'known');
}

// confirmModal에서 호출 — growth 주문 선택 완료
function applyGrowthSpellSelection(spellName) {
  if (!_growthSpellPending) return false;
  const {lv, slotKey, slotIdx} = _growthSpellPending;
  if (!state.growth[lv]) state.growth[lv] = {};
  if (!state.growth[lv].spells) state.growth[lv].spells = {};
  if (!state.growth[lv].spells[slotKey]) state.growth[lv].spells[slotKey] = [];
  state.growth[lv].spells[slotKey][slotIdx] = (typeof spellSlug === 'function') ? spellSlug(spellName) : spellName; // slug 저장
  _growthSpellPending = null;
  syncGrowthSpellsToState();
  renderGrowthPlan();
  renderSpells();
  save();
  return true;
}

function growthRemoveSpell(lv, slotKey, slotIdx) {
  if (!state.growth[lv]?.spells?.[slotKey]) return;
  state.growth[lv].spells[slotKey][slotIdx] = null;
  syncGrowthSpellsToState();
  renderGrowthPlan();
  renderSpells();
  save();
}

function growthClearSpells(lv) {
  if (!state.growth[lv]) return;
  delete state.growth[lv].spells;
  syncGrowthSpellsToState();
  renderGrowthPlan();
  renderSpells();
  save();
}

// growth의 주문 선택을 state.spells에 동기화
function syncGrowthSpellsToState() {
  const cid = state.selectedClass?.id;
  if (!cid || typeof CLASS_SPELL_TABLE === 'undefined' || !CLASS_SPELL_TABLE[cid]) return;
  if (!state.selectedClass.casting) return;

  // growth 주문을 기존 state.spells에 추가 (기존 주문 유지, 중복만 방지)
  const curLevel = getLevel();
  for (let lv = 1; lv <= curLevel; lv++) {
    const gs = state.growth[lv]?.spells;
    if (!gs) continue;
    // 캔트립
    if (gs.cantrip) {
      gs.cantrip.forEach(nm => {
        if (nm && !(state.spells.cantrip||[]).find(c => spellSame(c, nm))) {
          const _sp = getSpell(nm);
          state.spells.cantrip.push({id: _sp?.id || spellSlug(nm), name: spellDisplay(nm), rank: 0});
        }
      });
    }
    // 랭크별 known
    for (let r = 1; r <= 10; r++) {
      const arr = gs['rank'+r];
      if (!arr) continue;
      arr.forEach(nm => {
        if (nm && !(state.spells.known||[]).find(k => spellSame(k, nm) && k.rank === r)) {
          const _sp = getSpell(nm);
          state.spells.known.push({id: _sp?.id || spellSlug(nm), name: spellDisplay(nm), rank: r});
        }
      });
    }
  }
}

// ═══════════════════════════════════════════════
//  GROWTH PLAN — FAMILIAR SPELLBOOK (prepared casters: witch 등)
// ═══════════════════════════════════════════════

if (typeof _growthFamiliarExpanded === 'undefined') var _growthFamiliarExpanded = {};

// 위치 사역마: 레벨 1 초기 주문 수
var FAMILIAR_INIT = {
  witch:  {cantrip: 10, rank1: 5},  // + 후원자 교훈 1개
  wizard: {cantrip: 10, rank1: 7},  // 5 + 학파 교과 2개
};

// 해당 레벨에서 사역마가 배울 수 있는 최대 랭크
function getFamiliarMaxRank(classId, lv) {
  if (typeof CLASS_SPELL_TABLE === 'undefined' || !CLASS_SPELL_TABLE[classId]) return 0;
  const data = CLASS_SPELL_TABLE[classId][Math.min(lv,20)];
  if (!data) return 0;
  for (let r = 10; r >= 1; r--) {
    if ((data.slots[r-1] || 0) > 0) return r;
  }
  return 0;
}

// 전통 전체 접근 안내 카드 (cleric, druid — 성장계획 1레벨에만 표시)
function growthFullTraditionCardHTML() {
  const trad = state.selectedClass?.tradition || '';
  const tradNames = {divine:'신성', primal:'원시', arcane:'비전', occult:'오컬트'};
  const tradLabel = tradNames[trad] || trad;
  return `<div class="growth-slot filled" style="flex-wrap:wrap;cursor:default;">
    <div class="growth-slot-icon">📖</div>
    <div class="growth-slot-body">
      <div class="growth-slot-label">준비형 주문시전 Prepared Casting</div>
      <div class="growth-slot-value" style="font-size:11px;line-height:1.4;">${tradLabel} 전통의 모든 주문에 접근할 수 있습니다.<br>주문 탭의 <strong>📖 주문 기억</strong> 버튼으로 일일 준비하세요.</div>
    </div>
  </div>`;
}

// 주문서/사역마 주문 습득 카드
function growthFamiliarSpellCardHTML(lv) {
  const cid = state.selectedClass?.id;
  if (!cid) return '';
  const init = FAMILIAR_INIT[cid];
  if (!init && lv === 1) return '';

  const g = state.growth[lv] || {};
  const gf = g.familiarSpells || {};
  const maxRank = getFamiliarMaxRank(cid, lv);

  // 각 레벨에서 배울 주문 수 계산
  let slots = {};
  if (lv === 1 && init) {
    slots.cantrip = init.cantrip;
    slots.rank1 = init.rank1;
  } else if (lv >= 2) {
    // 레벨업마다 2개 — 접근 가능한 아무 랭크
    slots._free = 2;
  } else {
    return '';
  }

  // 자동 부여 주문 (후원자 교훈 등) — type:'known' 인 것만
  const autoKnown = getAutoKnownAtLevel(lv).filter(a => !a.isCantrip);
  const autoCantrips = getAutoKnownAtLevel(lv).filter(a => a.isCantrip);

  const expanded = !!_growthFamiliarExpanded[lv];

  if (lv === 1 && init) {
    // ── 레벨 1: 캔트립 N개 + 1랭크 N개 ──
    const cantripFilled = (gf.cantrip || []).filter(n => n).length;
    const rank1Filled = (gf.rank1 || []).filter(n => n).length;
    const totalNeeded = init.cantrip + init.rank1;
    const totalFilled = cantripFilled + rank1Filled + autoKnown.length + autoCantrips.length;
    const allFilled = cantripFilled >= init.cantrip && rank1Filled >= init.rank1;

    let summary = `캔트립 ${cantripFilled}/${init.cantrip}, 1랭크 ${rank1Filled + autoKnown.length}/${init.rank1 + autoKnown.length}`;

    const isWizard = cid === 'wizard';
    const sbIcon = isWizard ? '📖' : '🐈';
    const sbLabel = isWizard ? '주문서 Spellbook' : '사역마 주문 Familiar Spells';
    let html = `<div class="growth-slot ${allFilled ? 'filled' : ''}" onclick="toggleGrowthFamiliarExpand(${lv})" style="flex-wrap:wrap;">
      <div class="growth-slot-icon">${sbIcon}</div>
      <div class="growth-slot-body">
        <div class="growth-slot-label">${sbLabel}</div>
        <div class="growth-slot-value">${summary}</div>
      </div>
      ${!allFilled ? `<div class="growth-slot-badge">${totalNeeded - cantripFilled - rank1Filled}</div>` : ''}
    </div>`;

    if (expanded) {
      html += '<div class="growth-spell-detail" style="margin-left:32px;margin-bottom:8px;">';
      // 캔트립
      html += `<div style="font-size:10px;color:var(--accent);margin:6px 0 2px;font-weight:600;">캔트립 (${init.cantrip}개)</div>`;
      for (let i = 0; i < init.cantrip; i++) {
        const name = (gf.cantrip || [])[i] || null;
        html += _familiarSlotHTML(lv, 'cantrip', i, name, 0);
      }
      // 1랭크
      html += `<div style="font-size:10px;color:var(--accent);margin:6px 0 2px;font-weight:600;">1랭크 주문 (${init.rank1}개)</div>`;
      // 자동 부여
      autoKnown.forEach(a => {
        html += `<div class="growth-spell-slot" style="display:flex;align-items:center;gap:6px;padding:3px 6px;border-left:3px solid var(--accent);background:rgba(100,160,255,0.06);margin:2px 0;border-radius:4px;font-size:12px;">
          <span style="flex:1;">${a.name}</span>
          <span style="font-size:9px;color:var(--accent);">후원자 교훈</span>
        </div>`;
      });
      for (let i = 0; i < init.rank1; i++) {
        const name = (gf.rank1 || [])[i] || null;
        html += _familiarSlotHTML(lv, 'rank1', i, name, 1);
      }
      html += '</div>';
    }
    return html;
  } else if (slots._free) {
    // ── 레벨 2+: 자유 2개 ──
    const freeArr = gf.free || [];
    const filled = freeArr.filter(n => n).length;
    const allFilled = filled >= slots._free;

    // 선택된 주문 표시
    const display = freeArr.filter(n=>n).map(n => {
      if (typeof n === 'object') return `${spellDisplay(n.id||n.name)} (${n.rank}랭크)`;
      return spellDisplay(n);
    }).join(', ');

    const isWiz = cid === 'wizard';
    const sbIco = isWiz ? '📖' : '🐈';
    const sbLbl = isWiz ? '주문서 습득 Spellbook Learns' : '사역마 주문 습득 Familiar Learns';
    let html = `<div class="growth-slot ${allFilled ? 'filled' : ''}" onclick="toggleGrowthFamiliarExpand(${lv})" style="flex-wrap:wrap;">
      <div class="growth-slot-icon">${sbIco}</div>
      <div class="growth-slot-body">
        <div class="growth-slot-label">${sbLbl}</div>
        <div class="growth-slot-value">${allFilled ? display : filled + '/' + slots._free + ' 선택'}</div>
      </div>
      ${!allFilled ? `<div class="growth-slot-badge">${slots._free - filled}</div>` : ''}
    </div>`;

    if (expanded) {
      html += '<div class="growth-spell-detail" style="margin-left:32px;margin-bottom:8px;">';
      html += `<div style="font-size:10px;color:var(--text2);margin:4px 0 2px;">접근 가능한 아무 랭크에서 2개 선택 (최대 ${maxRank}랭크)</div>`;
      for (let i = 0; i < slots._free; i++) {
        const entry = freeArr[i] || null;
        const storedF = entry ? (typeof entry === 'object' ? (entry.id || entry.name) : entry) : null;
        const name = storedF ? spellDisplay(storedF) : null;
        const rank = entry ? (typeof entry === 'object' ? entry.rank : 0) : 0;
        if (name) {
          html += `<div class="growth-spell-slot" style="display:flex;align-items:center;gap:6px;padding:3px 6px;background:var(--bg2);margin:2px 0;border-radius:4px;font-size:12px;cursor:pointer;" onclick="event.stopPropagation();showInfo('spell','${String(storedF).replace(/'/g,"\\'")}')">
            <span style="flex:1;">${name} <span style="font-size:9px;color:var(--text2);">(${rank}랭크)</span></span>
            <span class="spell-del" onclick="event.stopPropagation();growthRemoveFamiliarSpell(${lv},${i});" style="color:var(--red);font-size:12px;cursor:pointer;">✕</span>
          </div>`;
        } else {
          html += `<div class="growth-spell-slot" style="display:flex;align-items:center;gap:6px;padding:3px 6px;background:var(--bg2);margin:2px 0;border-radius:4px;font-size:12px;cursor:pointer;opacity:0.6;" onclick="event.stopPropagation();openGrowthFamiliarFreePicker(${lv},${i},${maxRank})">
            <span style="flex:1;color:var(--text2);">선택 안 됨</span>
          </div>`;
        }
      }
      html += '</div>';
    }
    return html;
  }
  return '';
}

function _familiarSlotHTML(lv, key, idx, stored, rank) {
  if (stored) {
    const name = spellDisplay(stored); // slug → 표시명
    return `<div class="growth-spell-slot" style="display:flex;align-items:center;gap:6px;padding:3px 6px;background:var(--bg2);margin:2px 0;border-radius:4px;font-size:12px;cursor:pointer;" onclick="event.stopPropagation();showInfo('spell','${String(stored).replace(/'/g,"\\'")}')">
      <span style="flex:1;">${name}</span>
      <span class="spell-del" onclick="event.stopPropagation();growthRemoveFamiliarInitSpell(${lv},'${key}',${idx});" style="color:var(--red);font-size:12px;cursor:pointer;">✕</span>
    </div>`;
  }
  return `<div class="growth-spell-slot" style="display:flex;align-items:center;gap:6px;padding:3px 6px;background:var(--bg2);margin:2px 0;border-radius:4px;font-size:12px;cursor:pointer;opacity:0.6;" onclick="event.stopPropagation();openGrowthFamiliarInitPicker(${lv},'${key}',${idx},${rank})">
    <span style="flex:1;color:var(--text2);">선택 안 됨</span>
  </div>`;
}

function toggleGrowthFamiliarExpand(lv) {
  _growthFamiliarExpanded[lv] = !_growthFamiliarExpanded[lv];
  renderGrowthPlan();
}

// ── 사역마 주문 선택 모달 ──
let _growthFamiliarPending = null;

function openGrowthFamiliarInitPicker(lv, key, idx, rank) {
  _growthFamiliarPending = {lv, key, idx, rank, mode: 'init'};
  _spellSlotPending = null;
  _growthSpellPending = null;
  const isCantrip = key === 'cantrip';
  openModal('spell', isCantrip ? 'cantrip' : 'known');
}

function openGrowthFamiliarFreePicker(lv, idx, maxRank) {
  _growthFamiliarPending = {lv, idx, maxRank, mode: 'free'};
  _spellSlotPending = null;
  _growthSpellPending = null;
  // 모든 랭크 표시 (1~maxRank) — 특수 필터
  openModal('spell', 'known');
}

function applyGrowthFamiliarSelection(spellObj) {
  if (!_growthFamiliarPending) return false;
  const p = _growthFamiliarPending;
  _growthFamiliarPending = null;
  if (!state.growth[p.lv]) state.growth[p.lv] = {};
  if (!state.growth[p.lv].familiarSpells) state.growth[p.lv].familiarSpells = {};
  const gf = state.growth[p.lv].familiarSpells;

  if (p.mode === 'init') {
    if (!gf[p.key]) gf[p.key] = [];
    gf[p.key][p.idx] = spellObj.id || spellObj.name_ko; // slug 저장
  } else if (p.mode === 'free') {
    if (!gf.free) gf.free = [];
    gf.free[p.idx] = {id: spellObj.id || spellObj.name_ko, rank: spellObj.is_cantrip ? 0 : (spellObj.rank || 1)};
  }
  syncFamiliarSpellsToState();
  renderGrowthPlan();
  renderSpells();
  save();
  return true;
}

function growthRemoveFamiliarInitSpell(lv, key, idx) {
  if (!state.growth[lv]?.familiarSpells?.[key]) return;
  state.growth[lv].familiarSpells[key][idx] = null;
  syncFamiliarSpellsToState();
  renderGrowthPlan();
  save();
}

function growthRemoveFamiliarSpell(lv, idx) {
  if (!state.growth[lv]?.familiarSpells?.free) return;
  state.growth[lv].familiarSpells.free[idx] = null;
  syncFamiliarSpellsToState();
  renderGrowthPlan();
  save();
}

// growth → state.familiarSpells 구축 (주문서/사역마 보유 클래스만: wizard, witch)
function syncFamiliarSpellsToState() {
  const cid = state.selectedClass?.id;
  if (!cid || state.selectedClass.casting !== 'prepared') return;
  if (typeof CLASS_SPELL_TABLE === 'undefined' || !CLASS_SPELL_TABLE[cid]) return;
  // 주문서/사역마가 없는 클래스(cleric, druid 등)는 전통 전체 접근 → familiarSpells 불필요
  if (typeof FAMILIAR_INIT === 'undefined' || !FAMILIAR_INIT[cid]) { state.familiarSpells = null; return; }

  const fs = {cantrip: [], 1:[], 2:[], 3:[], 4:[], 5:[], 6:[], 7:[], 8:[], 9:[], 10:[]};
  const curLevel = getLevel();

  for (let lv = 1; lv <= curLevel; lv++) {
    const gf = state.growth[lv]?.familiarSpells;
    if (!gf) continue;
    // 레벨 1 init 슬롯
    if (gf.cantrip) gf.cantrip.forEach(n => { if (n && !fs.cantrip.includes(n)) fs.cantrip.push(n); });
    if (gf.rank1) gf.rank1.forEach(n => { if (n && !fs[1].includes(n)) fs[1].push(n); });
    // 자유 슬롯 (레벨 2+)
    if (gf.free) {
      gf.free.forEach(entry => {
        if (!entry) return;
        const sl = typeof entry === 'object' ? (entry.id || spellSlug(entry.name)) : spellSlug(entry); // slug
        const rank = typeof entry === 'object' ? entry.rank : 1;
        const key = rank === 0 ? 'cantrip' : rank;
        if (!fs[key]) fs[key] = [];
        if (!fs[key].includes(sl)) fs[key].push(sl);
      });
    }
  }

  // 자동 부여 주문 (후원자 교훈 등) — slug 보관
  for (let lv = 1; lv <= curLevel; lv++) {
    getAutoKnownAtLevel(lv).forEach(a => {
      const key = a.isCantrip ? 'cantrip' : (a.rank || 1);
      const sl = spellSlug(a.name);
      if (!fs[key]) fs[key] = [];
      if (!fs[key].includes(sl)) fs[key].push(sl);
    });
  }

  // 교육과정(Curriculum) = 선택한 서브클래스의 성장 데이터(subclass.curriculum)가 주문서에 부여하는 주문.
  //   대원칙 0: 서브클래스 성장 데이터를 런타임이 직접 읽음(클래스 id 하드코딩·효과 탭 경유 아님).
  //   교육과정을 가진 서브클래스(현재=위저드 학파)면 자동 적용 — 시전 가능 랭크까지 풀 전체를 주문서에 편입.
  const _currSub = _curriculumSubclass();
  if (_currSub) {
    const curr = _currSub.curriculum;
    const maxRank = Math.min(10, Math.ceil(curLevel / 2));
    Object.keys(curr).forEach(rk => {
      const isC = rk === 'cantrip';
      const rank = isC ? 0 : parseInt(rk);
      // 그 랭크 주문 슬롯을 얻는 레벨(rank r ⇒ lv ≥ 2r−1) 이상일 때만 주문서에 편입
      if (!isC && (rank > maxRank || curLevel < 2 * rank - 1)) return;
      const key = isC ? 'cantrip' : rank;
      if (!fs[key]) fs[key] = [];
      (curr[rk] || []).forEach(e => {
        const sl = e.spell || (e.name_ko ? spellSlug(e.name_ko) : null);
        if (sl && !fs[key].includes(sl)) fs[key].push(sl);
      });
    });
  }

  state.familiarSpells = fs;
}

// 교육과정(curriculum)을 실은 현재 선택 서브클래스 — 대원칙 0: 서브클래스 성장 데이터. 없으면 null.
//   ⚠ 클래스 id 하드코딩 없음. subclass.curriculum 유무로만 판정(데이터 구동) → 다른 클래스가 교육과정을
//   가져도 그대로 동작. curriculum은 build_subclasses가 subclasses.json에 실음.
function _curriculumSubclass() {
  return (state.selectedSubclass && state.selectedSubclass.curriculum) ? state.selectedSubclass : null;
}

// 현재 서브클래스 교육과정 주문 slug 전체 집합(랭크 무관). 교육과정 전용 슬롯 제한/표시에 사용.
function _wizardCurriculumSet() {
  const sub = _curriculumSubclass();
  const set = new Set();
  if (!sub) return set;
  Object.keys(sub.curriculum).forEach(rk => {
    (sub.curriculum[rk] || []).forEach(e => {
      const sl = e.spell || (e.name_ko ? spellSlug(e.name_ko) : null);
      if (sl) set.add(sl);
    });
  });
  return set;
}
// 특정 (rank, idx) 슬롯이 교육과정 전용 보너스 슬롯인지 — 각 랭크의 마지막 슬롯.
function _isCurriculumSlot(rank, idx, slotMax) {
  return !!(state._curriculumSlotRanks && state._curriculumSlotRanks[rank] && idx === slotMax - 1);
}

// ═══════════════════════════════════════════════
//  PREPARED SPELL SLOT MANAGEMENT
// ═══════════════════════════════════════════════

let _memorizeActiveSlot = null; // {rank, idx}

function openMemorizeModal() {
  // v0.299: 전 시전자가 준비형(클레릭식) → 즉흥(바드/소서러)도 이 모달로 전통 전체 준비.
  if (!state.selectedClass || !castProfile()) return;
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  modalType = 'memorize';
  document.getElementById('modal-title').textContent = '📖 주문 기억 — 일일 준비';
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = 'none';
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  // 모달 푸터의 확인 버튼으로 스코프 (기어 메뉴의 .btn-confirm을 잘못 잡던 버그 수정)
  const confirmBtn = document.querySelector('#modal-overlay .modal-footer .btn-confirm');
  if (confirmBtn) { confirmBtn.style.display = ''; confirmBtn.textContent = '준비 완료'; }

  _memorizeActiveSlot = null;
  if (!state.preparedSpells) state.preparedSpells = {cantrip: []};

  // 모바일에서 주문 선택 목록(modal-detail)이 숨겨지지 않도록 마커 클래스 부여
  const bodyEl = document.getElementById('modal-body');
  if (bodyEl) bodyEl.classList.add('mem-modal');

  _renderMemorizeSlots();
  _renderMemorizeDetail();

  const listEl = document.querySelector('#modal-overlay .modal-list');
  if (listEl) listEl.style.display = '';
}

function _renderMemorizeSlots() {
  const container = document.getElementById('modal-options');
  if (!container) return;

  const lv = getLevel();
  const maxRank = Math.min(10, Math.ceil(lv / 2)) || 1;
  const cantripSlots = state.cantripSlots || 5;
  const active = _memorizeActiveSlot;
  let html = '';

  // 캔트립
  html += `<div style="padding:6px 8px;border-bottom:1px solid var(--border);">
    <div style="font-size:12px;font-weight:600;color:var(--accent);margin-bottom:4px;">캔트립 (${cantripSlots}개)${(state._curriculumSlotRanks && state._curriculumSlotRanks[0]) ? ' <span style="font-size:10px;font-weight:400;color:var(--gold);">+ 교육과정 슬롯 1</span>' : ''}</div>`;
  for (let i = 0; i < cantripSlots; i++) {
    const name = (state.preparedSpells.cantrip || [])[i] || null;
    const isActive = active && active.rank === 0 && active.idx === i;
    const isCurr = _isCurriculumSlot(0, i, cantripSlots);
    html += `<div onclick="_memorizeSelectSlot(0,${i})" style="display:flex;align-items:center;gap:6px;padding:5px 8px;margin:2px 0;border-radius:4px;cursor:pointer;font-size:12px;
      background:${isActive ? 'var(--accent)' : name ? 'var(--bg3)' : 'var(--bg2)'};
      color:${isActive ? '#000' : 'var(--text1)'};
      border:1px solid ${isActive ? 'var(--accent)' : (isCurr ? 'var(--gold)' : 'var(--border)')};${isCurr && !isActive ? 'border-left-width:3px;' : ''}">
      <span style="font-size:10px;min-width:18px;color:${isActive?'#000':'var(--text2)'};">${i+1}.</span>
      <span style="flex:1;display:inline-flex;align-items:center;min-width:0;">${name ? ((typeof iconImg==='function'?iconImg('spell',getSpell(name)):'')+spellDisplay(name)) : `<span style="opacity:0.4;">${isCurr ? '교육과정 전용' : '빈 슬롯'}</span>`}</span>
      ${name ? `<span onclick="event.stopPropagation();_memorizeClearSlot(0,${i})" style="color:${isActive?'#000':'var(--red)'};font-size:12px;padding:0 2px;cursor:pointer;">✕</span>` : ''}
    </div>`;
  }
  html += `</div>`;

  // 랭크별
  for (let r = 1; r <= maxRank; r++) {
    const slotMax = parseInt(state.spellSlots?.[r] || 0);
    if (slotMax === 0) continue;
    const _hasCurr = !!(state._curriculumSlotRanks && state._curriculumSlotRanks[r]);
    html += `<div style="padding:6px 8px;border-bottom:1px solid var(--border);">
      <div style="font-size:12px;font-weight:600;color:var(--accent);margin-bottom:4px;">${r}랭크 (${slotMax}개)${_hasCurr ? ' <span style="font-size:10px;font-weight:400;color:var(--gold);">+ 교육과정 슬롯 1</span>' : ''}</div>`;
    for (let i = 0; i < slotMax; i++) {
      const name = (state.preparedSpells[r] || [])[i] || null;
      const isActive = active && active.rank === r && active.idx === i;
      const isCurr = _isCurriculumSlot(r, i, slotMax);
      html += `<div onclick="_memorizeSelectSlot(${r},${i})" style="display:flex;align-items:center;gap:6px;padding:5px 8px;margin:2px 0;border-radius:4px;cursor:pointer;font-size:12px;
        background:${isActive ? 'var(--accent)' : name ? 'var(--bg3)' : 'var(--bg2)'};
        color:${isActive ? '#000' : 'var(--text1)'};
        border:1px solid ${isActive ? 'var(--accent)' : (isCurr ? 'var(--gold)' : 'var(--border)')};${isCurr && !isActive ? 'border-left-width:3px;' : ''}">
        <span style="font-size:10px;min-width:18px;color:${isActive?'#000':'var(--text2)'};">${i+1}.</span>
        <span style="flex:1;display:inline-flex;align-items:center;min-width:0;">${name ? ((typeof iconImg==='function'?iconImg('spell',getSpell(name)):'')+spellDisplay(name)) : `<span style="opacity:0.4;">${isCurr ? '교육과정 전용' : '빈 슬롯'}</span>`}</span>
        ${name ? `<span onclick="event.stopPropagation();_memorizeClearSlot(${r},${i})" style="color:${isActive?'#000':'var(--red)'};font-size:12px;padding:0 2px;cursor:pointer;">✕</span>` : ''}
      </div>`;
    }
    html += `</div>`;
  }

  container.innerHTML = html;
}

function _renderMemorizeDetail() {
  const detail = document.getElementById('modal-detail');
  if (!detail) return;
  const active = _memorizeActiveSlot;
  if (!active) {
    detail.innerHTML = '<div class="modal-detail-empty">슬롯을 선택하면 준비할 주문 목록이 표시됩니다.</div>';
    return;
  }

  const isCantrip = active.rank === 0;
  const rank = active.rank;
  const fs = state.familiarSpells;
  // 배우기 단계 폐지(v0.298) — 모든 시전자가 전통 전체에서 준비(클레릭식). 주문서/사역마 습득 한도 제거.
  //   (구: hasSpellbook = !!fs → 위저드/위치를 주문서로 제한. 이제 아래 전통 전체 분기를 전원 사용.)
  const hasSpellbook = false;

  // 선택 가능한 주문 목록 구축
  let available = [];
  if (hasSpellbook) {
    // 주문서/사역마에서 가져오기
    if (isCantrip) {
      (fs.cantrip || []).forEach(name => available.push({name, note: ''}));
    } else {
      for (let sr = 1; sr <= rank; sr++) {
        (fs[sr] || []).forEach(name => {
          available.push({name, note: sr < rank ? `${sr}랭크 고양` : ''});
        });
      }
    }
  } else if (typeof _allSpells === 'function' && _allSpells().length) {
    // 클레릭/드루이드: 전통 목록 전체에서 선택
    const trad = (castProfile() || {}).tradition || '';   // 클래스·서브클래스 또는 주문 시전 헌신의 전통
    const _deitySet = (typeof deitySpellSlugSet === 'function') ? deitySpellSlugSet() : new Set();  // 신격 주문=전통 무관 편입
    _allSpells().forEach(sp => {
      if (sp.is_focus) return;
      if (isCantrip && !sp.is_cantrip) return;
      if (!isCantrip && (sp.is_cantrip || sp.rank > rank)) return;
      if (trad && trad !== 'any' && sp.traditions && !sp.traditions.includes(trad) && !_deitySet.has(sp.id)) return;
      const note = (!isCantrip && sp.rank < rank) ? `${sp.rank}랭크 고양` : '';
      available.push({name: sp.id || sp.name_ko, note}); // slug 저장(표시는 아래 spellDisplay)
    });
  }

  // 위저드 교육과정 전용 보너스 슬롯 = 교육과정 주문만 준비 가능(정본 제한)
  const _slotMax = isCantrip ? (state.cantripSlots || 5) : parseInt(state.spellSlots?.[rank] || 0);
  const isCurrSlot = _isCurriculumSlot(isCantrip ? 0 : rank, active.idx, _slotMax);
  if (isCurrSlot) {
    const currSet = _wizardCurriculumSet();
    available = available.filter(a => currSet.has(a.name));
  }

  if (available.length === 0) {
    const msg = isCurrSlot ? '교육과정 전용 슬롯입니다.<br>이 랭크의 교육과정 주문이 아직 없습니다.'
      : (hasSpellbook ? '주문서에 이 랭크의 주문이 없습니다.<br>빌더에서 주문을 배우세요.' : '이 랭크에 사용 가능한 주문이 없습니다.');
    detail.innerHTML = `<div class="modal-detail-empty">${msg}</div>`;
    return;
  }

  const label = isCantrip ? '캔트립' : `${rank}랭크`;
  detail.innerHTML = `<div style="padding:8px;">
    <div style="font-size:13px;font-weight:600;color:var(--accent);margin-bottom:8px;">슬롯 ${active.idx+1} — ${label} 주문 선택${isCurrSlot ? ' <span style="color:var(--gold);font-size:11px;">· 교육과정 전용</span>' : ''}
      <span style="font-weight:400;color:var(--text2);font-size:11px;">(이름을 누르면 상세 · 「준비」로 슬롯 배치)</span></div>
    <input id="mem-spell-filter" oninput="_memFilterSpells(this.value)" placeholder="🔍 주문 이름·특성 검색" autocomplete="off"
      style="width:100%;box-sizing:border-box;padding:6px 10px;margin-bottom:8px;background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:6px;font-size:12px;">
    <div id="mem-spell-list"></div></div>`;
  const listEl = detail.querySelector('#mem-spell-list');
  if (!listEl) return;
  available.forEach(({name, note}) => {
    const spellData = getSpell(name);
    const actions = typeof getActionIcons === 'function' ? getActionIcons(spellData?.actions) : '';
    const wrap = document.createElement('div');
    wrap.className = 'mem-spell';
    // 검색 데이터(이름 한글/영문 + 특성) — _memFilterSpells가 사용.
    wrap.dataset.search = [spellDisplay(name), spellData?.name_en, ...((spellData?.traits) || []), ...((spellData?.traditions) || [])].filter(Boolean).join(' ').toLowerCase();
    const ic = (typeof iconImg === 'function') ? iconImg('spell', spellData || {name}) : '';
    wrap.innerHTML = `
      <div class="mem-spell-row">
        <span class="mem-spell-name">${ic}${spellDisplay(name)}${actions ? ' <span class="spell-actions-inline">'+actions+'</span>' : ''}</span>
        ${note ? `<span class="mem-spell-note">${note}</span>` : ''}
        <button class="mem-prep-btn">준비</button>
        <span class="ls-chevron">▾</span>
      </div>
      <div class="mem-spell-detail"></div>`;
    const row = wrap.querySelector('.mem-spell-row');
    const btn = wrap.querySelector('.mem-prep-btn');
    const dd = wrap.querySelector('.mem-spell-detail');
    // 「준비」 버튼 — 슬롯 배치 (펼침과 분리)
    if (btn) btn.onclick = (e) => { e.stopPropagation(); _memorizeAssign(name); };
    // 이름 행 클릭 — 인라인 아코디언으로 주문 상세 펼침/접힘
    if (row) row.onclick = () => {
      const wasOpen = wrap.classList.contains('expanded');
      listEl.querySelectorAll('.mem-spell.expanded').forEach(w => w.classList.remove('expanded'));
      if (!wasOpen) {
        if (dd && !dd.dataset.filled) {
          dd.innerHTML = (typeof _learnSpellDetailHtml === 'function' && spellData)
            ? _learnSpellDetailHtml(spellData)
            : (spellData?.desc || '<span style="color:var(--text2);">설명 없음</span>');
          dd.dataset.filled = '1';
        }
        wrap.classList.add('expanded');
      }
    };
    listEl.appendChild(wrap);
  });
}

// memorize 모달 주문 목록 검색/필터 — 이름(한/영)·특성·전통으로 필터(v0.301).
function _memFilterSpells(q) {
  q = String(q || '').trim().toLowerCase();
  const rows = document.querySelectorAll('#mem-spell-list .mem-spell');
  rows.forEach(w => {
    const hay = w.dataset.search || (w.querySelector('.mem-spell-name')?.textContent || '').toLowerCase();
    w.style.display = (!q || hay.indexOf(q) >= 0) ? '' : 'none';
  });
}

function _memorizeSelectSlot(rank, idx) {
  _memorizeActiveSlot = {rank, idx};
  _renderMemorizeSlots();
  _renderMemorizeDetail();
  // 모바일: 슬롯 아래로 쌓이는 주문 선택 목록이 보이도록 스크롤
  if (window.innerWidth <= 900) {
    const detail = document.getElementById('modal-detail');
    if (detail) detail.scrollIntoView({behavior:'smooth', block:'start'});
  }
}

function _memorizeAssign(spellName) {
  if (!_memorizeActiveSlot) return;
  const {rank, idx} = _memorizeActiveSlot;
  if (!state.preparedSpells) state.preparedSpells = {cantrip: []};
  const key = rank === 0 ? 'cantrip' : rank;
  if (!state.preparedSpells[key]) state.preparedSpells[key] = [];
  state.preparedSpells[key][idx] = spellName;
  // 다음 빈 슬롯으로 자동 이동
  _memorizeAdvanceSlot(rank, idx);
  _renderMemorizeSlots();
  _renderMemorizeDetail();
}

function _memorizeClearSlot(rank, idx) {
  const key = rank === 0 ? 'cantrip' : rank;
  if (state.preparedSpells?.[key]) state.preparedSpells[key][idx] = null;
  _renderMemorizeSlots();
  if (_memorizeActiveSlot?.rank === rank && _memorizeActiveSlot?.idx === idx) {
    _renderMemorizeDetail();
  }
}

function _memorizeAdvanceSlot(curRank, curIdx) {
  // 같은 랭크의 다음 빈 슬롯, 없으면 다음 랭크
  const lv = getLevel();
  const maxRank = Math.min(10, Math.ceil(lv / 2)) || 1;
  const ranks = [0]; // cantrip first
  for (let r = 1; r <= maxRank; r++) {
    if ((state.spellSlots?.[r] || 0) > 0) ranks.push(r);
  }
  const curRankPos = ranks.indexOf(curRank);
  for (let ri = curRankPos; ri < ranks.length; ri++) {
    const r = ranks[ri];
    const key = r === 0 ? 'cantrip' : r;
    const max = r === 0 ? (state.cantripSlots || 5) : (state.spellSlots?.[r] || 0);
    const startIdx = (ri === curRankPos) ? curIdx + 1 : 0;
    for (let i = startIdx; i < max; i++) {
      if (!(state.preparedSpells?.[key]?.[i])) {
        _memorizeActiveSlot = {rank: r, idx: i};
        return;
      }
    }
  }
  // 모든 슬롯이 채워짐
  _memorizeActiveSlot = null;
}

function openPrepareSpellForSlot(rank, slotIdx) {
  // v0.299: 전 시전자 클레릭식 — 빈 슬롯 클릭 = 전통 전체 memorize 모달을 해당 슬롯 포커스로 연다.
  //   (구: 주문서/사역마 familiarSpells 한정 목록 → 배우기 필요. 이제 배우기 폐지, 전통 전체 준비.)
  if (typeof openMemorizeModal !== 'function') return;
  openMemorizeModal();
  if (typeof _memorizeSelectSlot === 'function') _memorizeSelectSlot(rank, slotIdx);
}

function castPreparedSpell(rank, slotIdx) {
  state.spellSlotsUsed = state.spellSlotsUsed || {};
  state.spellSlotsUsed[rank] = state.spellSlotsUsed[rank] || {};
  state.spellSlotsUsed[rank][slotIdx] = true;
  renderSpells();
  save();
}

function unprepareSlot(rank, slotIdx) {
  if (!state.preparedSpells) return;
  const key = rank === 0 ? 'cantrip' : rank;
  if (state.preparedSpells[key]) state.preparedSpells[key][slotIdx] = null;
  renderSpells();
  save();
}

function longRest() {
  // 모든 소모된 슬롯 복원 (준비 내용은 유지)
  state.spellSlotsUsed = {};
  if (typeof xcastRestAll === 'function') xcastRestAll();
  // 집중 포인트도 복원
  const fpCur = document.getElementById('fp-cur');
  const fpMax = document.getElementById('fp-max');
  if (fpCur && fpMax) fpCur.value = fpMax.value;
  // 선천적 주문 사용 초기화
  state.innateSpellsUsed = {};
  renderSpells();
  save();
}

// ═══════════════════════════════════════════════
//  MODAL SYSTEM
// ═══════════════════════════════════════════════

let modalContext = null;

function openModal(type, ctx) {
  modalType = type;
  modalContext = ctx || null;
  modalSelected = null;

  // 증강 모달은 별도 처리
  if (type === 'boost') { openBoostModal(ctx && ctx.level); return; }

  // ── FVTT 카탈로그 로딩 게이트 ──
  // 관련 어댑터가 준비 안 됐으면 빈 목록 대신 "로딩 중"을 보여주고 상호작용을 막은 뒤,
  // 준비되면 재오픈해 정상 렌더. (느린 모바일에서 빈 모달을 만지다 확정이 막히던 문제 방지)
  const _equipTypes = ['weapon','armor','shield','equip-weapon','equip-armor','equip-shield','equip-gear'];
  let _dataReady = true;
  if (type === 'class') _dataReady = !(typeof PF2eClass !== 'undefined' && PF2eClass.ready && !PF2eClass.ready());
  else if (type === 'background') _dataReady = !(typeof PF2eBg !== 'undefined' && PF2eBg.ready && !PF2eBg.ready());
  else if (type === 'ancestry' || type === 'heritage') _dataReady = !(typeof PF2eAnc !== 'undefined' && PF2eAnc.ready && !PF2eAnc.ready());
  else if (type === 'feat') _dataReady = !(typeof PF2eFeat !== 'undefined' && PF2eFeat.ready && !PF2eFeat.ready());
  else if (type === 'spell') _dataReady = !(typeof PF2eSpell !== 'undefined' && PF2eSpell.ready && !PF2eSpell.ready());
  else if (_equipTypes.includes(type)) _dataReady = !(typeof _equipUseFvtt === 'function') || _equipUseFvtt();
  if (!_dataReady) {
    const _reopen = (ok) => { if (ok !== false && modalType === type) openModal(type, ctx); };
    if (['class','ancestry','heritage','background'].includes(type) && typeof _ensureAncData === 'function') _ensureAncData().then(_reopen);
    else if ((type === 'feat' || type === 'spell') && typeof _ensureAllCatalogs === 'function') _ensureAllCatalogs().then(_reopen);
    else if (_equipTypes.includes(type) && typeof _ensureEquipData === 'function') _ensureEquipData().then(_reopen);
    else if (typeof _ensureAllCatalogs === 'function') _ensureAllCatalogs().then(_reopen);
  }

  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-search').value = '';

  const titles = {
    class:'클래스 선택', ancestry:'혈통 선택', background:'배경 선택',
    heritage:'유산 선택', subclass:'서브클래스 선택', feat:'재주 선택', spell:'주문 선택',
    weapon:'무기 선택', armor:'방어구 선택', shield:'방패 선택',
    'equip-weapon':'무기 추가 (인벤토리)', 'equip-armor':'방어구 추가 (인벤토리)', 'equip-shield':'방패 추가 (인벤토리)', 'equip-gear':'장비 추가 (인벤토리)'
  };
  document.getElementById('modal-title').textContent = titles[type]||type;

  // 검색창 표시 여부
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = ['class','ancestry','background'].includes(type) ? 'none' : '';

  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
  if (type==='feat') buildFeatFilters(ctx);
  else if (type==='spell') buildSpellFilters();
  else if (type==='weapon' || type==='equip-weapon') buildWeaponFilters();
  // 서브클래스 모달 제목에 클래스/유형 표시
  if (type==='subclass' && state.selectedClass) {
    const subs = SUBCLASS_DB.filter(s => s.class_id === state.selectedClass.id);
    const stype = subs[0]?.subclass_type || '서브클래스';
    document.getElementById('modal-title').textContent = `${state.selectedClass.name} — ${stype} 선택`;
  }

  // 초기 선택 UI가 있는 타입은 footer 숨김 (자체 확인 버튼 사용)
  const footer = document.querySelector('#modal-overlay .modal-footer');
  if (footer) footer.style.display = ['class','ancestry','background'].includes(type) ? 'none' : '';

  // 미준비: 로딩 안내만 표시하고 종료(준비되면 위 게이트가 재오픈해 정상 렌더)
  if (!_dataReady) {
    const _opts = document.getElementById('modal-options');
    if (_opts) _opts.innerHTML = '<div style="padding:28px 16px;text-align:center;color:var(--text2);font-size:13px;line-height:1.7;">데이터를 불러오는 중입니다…<br><span style="font-size:11px;">잠시 후 목록이 표시됩니다.</span></div>';
    const _det = document.getElementById('modal-detail'); if (_det) _det.innerHTML = '';
    return;
  }

  renderOptions(getOptionsData(type));

  // ── 이미 선택된 항목이 있으면 자동 선택 + 상세 패널 표시 ──
  let preselected = null;
  if (type === 'class' && state.selectedClass) preselected = state.selectedClass;
  else if (type === 'ancestry' && state.selectedAncestry) preselected = state.selectedAncestry;
  else if (type === 'background' && state.selectedBackground) preselected = state.selectedBackground;
  else if (type === 'heritage' && state.selectedHeritage) preselected = state.selectedHeritage;
  if (preselected) {
    const rows = document.querySelectorAll('#modal-options .opt-row');
    for (const row of rows) {
      const nameEl = row.querySelector('.opt-row-name');
      const name = nameEl ? nameEl.textContent.trim() : '';
      const matchName = preselected.name || preselected.name_ko || '';
      if (name === matchName) {
        row.click();
        break;
      }
    }
  }
  // ── 재주(성장 빌더): 슬롯에 이미 선택된 재주가 있으면 하이라이트 + 상세 표시 ──
  // 클래스/배경과 동일한 재오픈 경험(목록 유지 + 선택된 항목 하이라이트).
  else if (type === 'feat' && growthPendingKey !== null && growthPendingLevel !== null) {
    const _curFeat = state.growth && state.growth[growthPendingLevel] && state.growth[growthPendingLevel][growthPendingKey];
    if (_curFeat) {
      const _matchKo = String(_curFeat).split(' (')[0].trim();
      const rows = document.querySelectorAll('#modal-options .opt-row');
      for (const row of rows) {
        const nameEl = row.querySelector('.opt-row-name');
        if (nameEl && nameEl.textContent.trim() === _matchKo) { row.click(); break; }
      }
    }
  }
}

function _searchFilter(arr) {
  const q = (document.getElementById('modal-search')?.value||'').toLowerCase();
  if (!q) return arr;
  return arr.filter(i => (i.name_ko||i.name||'').toLowerCase().includes(q) || (i.name_en||i.en||'').toLowerCase().includes(q) || (i.summary||'').toLowerCase().includes(q));
}

function getOptionsData(type) {
  const _ancReady = (typeof PF2eAnc !== 'undefined' && PF2eAnc.ready && PF2eAnc.ready());
  if (type==='class') {
    // 클래스 = FVTT 카탈로그(PF2eClass) 단일 소스(27). 미준비 시 openModal 게이트가 재오픈.
    return (typeof PF2eClass !== 'undefined' && PF2eClass.ready && PF2eClass.ready()) ? PF2eClass.classList() : [];
  }
  if (type==='ancestry') return _ancReady ? PF2eAnc.ancestryList() : [];
  if (type==='background') return (typeof PF2eBg !== 'undefined' && PF2eBg.ready && PF2eBg.ready()) ? PF2eBg.backgroundList() : [];
  if (type==='heritage') {
    if (!_ancReady) return [];   // 미준비 시 openModal 게이트가 로드 후 재오픈
    const ancId = state.selectedAncestry && state.selectedAncestry.id;
    // ancestry==null = 다목적 유산(네피림/체인질링/댐피르 등) → 항상 노출. 연결형은 선택 혈통 매칭
    return PF2eAnc.heritageList().filter(h => h.ancestry == null || !ancId || h.ancestry === ancId);
  }
  if (type==='subclass') return state.selectedClass ? SUBCLASS_DB.filter(s => s.class_id === state.selectedClass.id) : [];
  if (type==='feat') return filterFeats();
  if (type==='spell') return filterSpells();
  if (type==='weapon' || type==='equip-weapon') return filterWeapons();
  const _eqList = (t) => (typeof PF2eEquip!=='undefined' && PF2eEquip.legacyList) ? PF2eEquip.legacyList(t ? {type:t} : {}) : [];
  if (type==='armor' || type==='equip-armor') return _searchFilter(_eqList('armor'));
  if (type==='shield' || type==='equip-shield') return _searchFilter(_eqList('shield'));
  if (type==='equip-gear') return _searchFilter(_eqList().filter(i => i.damage===undefined && i.ac_bonus===undefined && i.hardness===undefined));
  return [];
}

function buildFeatFilters(ctx) {
  const fbar = document.getElementById('modal-filterbar');
  if (!fbar) return;
  const fromGrowth = !!growthPendingKey;

  if (fromGrowth) {
    // 성장 빌더에서 호출 시 필터 UI 숨김 (사용자 변경 불가)
    fbar.innerHTML = '';
  } else {
    const cats = [...new Set((typeof _allFeats === 'function' ? _allFeats() : []).map(f=>f.category))].sort();
    fbar.innerHTML = `
      <select id="filter-feat-cat" onchange="renderOptions(getOptionsData('feat'))">
        <option value="">전체 분류</option>
        ${cats.map(c=>`<option value="${c}">${c}</option>`).join('')}
      </select>
      <select id="filter-feat-lv" onchange="renderOptions(getOptionsData('feat'))">
        <option value="">전체 레벨</option>
        ${[1,2,4,6,8,10,12,14,16,18,20].map(n=>`<option value="${n}">${n}레벨 이하</option>`).join('')}
      </select>`;
    const catSel = document.getElementById('filter-feat-cat');
    const lvSel = document.getElementById('filter-feat-lv');
    if (catSel && lvSel) {
      if (ctx === 'class' && state.selectedClass) {
        catSel.value = state.selectedClass.id;
      } else if (ctx === 'ancestry') {
        catSel.value = 'ancestry';
      } else if (ctx === 'general') {
        catSel.value = 'general';
      } else if (ctx === 'skill') {
        catSel.value = 'skill';
      }
      const lv = getLevel();
      const opt = [...lvSel.options].reverse().find(o => parseInt(o.value) <= lv);
      if (opt) lvSel.value = opt.value;
    }
  }
}

function buildSpellFilters() {
  // 필터 UI 없음 — 슬롯 타입에 맞게 자동 필터링
  const fbar = document.getElementById('modal-filterbar');
  if (fbar) fbar.innerHTML = '';
}

function buildWeaponFilters() {
  const fbar = document.getElementById('modal-filterbar');
  if (!fbar) return;
  const _wl = (typeof PF2eEquip!=='undefined' && PF2eEquip.legacyList) ? PF2eEquip.legacyList({type:'weapon'}) : [];
  const cats = [...new Set(_wl.map(w=>w.category))].sort();
  fbar.innerHTML = `
    <select id="filter-wpn-cat" onchange="renderOptions(getOptionsData('weapon'))">
      <option value="">전체 분류</option>
      ${cats.map(c=>`<option value="${c}">${c}</option>`).join('')}
    </select>`;
}

// ── 구조화 prereqs 단일 조건 체크 ──
function _checkOnePrereq(cond) {
  // 기술 숙련도: {skill:'religion', rank:2}
  if (cond.skill) {
    const sk = (typeof SKILLS !== 'undefined') ? SKILLS.find(s => s.id === cond.skill) : null;
    if (!sk) return true; // 알 수 없는 기술 → 통과
    const cur = parseInt(document.getElementById('sk-prof-'+sk.id)?.value||0);
    return cur >= (cond.rank || 2);
  }
  // 지각: {perception:6}
  if (cond.perception != null) {
    const cur = parseInt(document.getElementById('prof-perc')?.value||0);
    return cur >= cond.perception;
  }
  // 지식(아무 지식): {lore:4}
  if (cond.lore != null) {
    const loreSkills = (typeof SKILLS !== 'undefined') ? SKILLS.filter(s => s.isLore) : [];
    const anyLore = loreSkills.some(s => {
      const cur = parseInt(document.getElementById('sk-prof-'+s.id)?.value||0);
      return cur >= cond.lore;
    });
    if (anyLore) return true;
    // 부여 지식은 DOM 슬롯 랭크(위 anyLore)에 이미 반영됨(출처 기반, assignLoreSlots). 별도 체크 불필요.
    return false;
  }
  // 능력치: {ability:'cha', min:2}
  if (cond.ability) {
    return getMod(cond.ability) >= (cond.min || 0);
  }
  // 시야: {vision:'darkvision'} or {vision:'low-light'} (v526~ enum)
  if (cond.vision) {
    const curVision = state.vision || state.selectedAncestry?.vision || 'none';
    return (VISION_RANK[curVision]||0) >= (VISION_RANK[cond.vision]||0);
  }
  // 신성 원천 선택: {divineFont:'heal' | 'harm' | 'either'} — state.divineFont 직접 비교
  if (cond.divineFont) {
    const cur = state.divineFont;
    if (!cur) return false;
    if (cond.divineFont === 'either') return cur === 'heal' || cur === 'harm';
    return cur === cond.divineFont;
  }
  // 재주 보유: {feat, featSlug}. ★ featSlug 있으면 슬러그로만 체크(번역명 무관, slug 원칙).
  if (cond.featSlug) {
    const fs2 = cond.featSlug;
    // aliasSlug: 일반 재주 「방패 막기」(shield-block-feat)는 선행조건 「방패 막기」(shield-block)를 채운다
    const alias = id => { const f = (typeof getFeat === 'function') ? getFeat(id) : null; return f && f.aliasSlug; };
    return Object.values(state.feats).flat().some(ff =>
      ff && ff.id && (ff.id === fs2 || (typeof featSlug === 'function' && featSlug(ff.id) === fs2) || alias(ff.id) === fs2));
  }
  // 레거시(PREREQ_GROUPS, featSlug 없음): 이름 매칭 폴백
  if (cond.feat) {
    const allFeats = Object.values(state.feats).flat().filter(ff => ff?.name);
    return allFeats.some(ff => {
      const ko = ff.name.split(' (')[0].trim();
      const enM = ff.name.match(/\(([^)]+)\)$/);
      const en = enM ? enM[1].trim() : '';
      return en === cond.feat || ko === cond.feat;
    });
  }
  // 혈통: {ancestry:'엘프'}
  if (cond.ancestry) {
    if (state.selectedAncestry?.traits?.includes(cond.ancestry)) return true;
    if (getHeritageEffects(state.selectedHeritage).extraFeats?.includes(cond.ancestry)) return true;
    // 양자 혈통
    const adopted = Object.values(state.feats).flat().some(ff =>
      ff && featSlug(ff) === 'adopted-ancestry' && ff.choice && (typeof ANCESTRY_NAME_MAP !== 'undefined') && ANCESTRY_NAME_MAP[ff.choice] === cond.ancestry
    );
    return adopted;
  }
  // 유산: {heritage:'천상 혈통'}
  if (cond.heritage) {
    return nameMatches(cond.heritage, state.selectedHeritage);
  }
  // 서브클래스: {subclass:'order-leaf'} — slug(정본, build_prereqs가 slug emit). 레거시 이름도 폴백 매칭.
  if (cond.subclass) {
    const c = cond.subclass;
    const matchSub = (sub) => {
      if (!sub) return false;
      if (sub.id === c || sub.slug === c) return true;   // ★ slug 판정(정본)
      // 레거시(구 PREREQ_GROUPS 등) 이름 폴백
      if (nameMatches(c, sub)) return true;
      const firstWord = String(c).split(' ')[0];
      if (sub.name_ko && firstWord === sub.name_ko) return true;
      if (sub.name_en && firstWord.toLowerCase() === sub.name_en.toLowerCase()) return true;
      return false;
    };
    if (matchSub(state.selectedSubclass)) return true;
    // 추가 서브클래스 (다양한 뮤즈 등)
    if (typeof SUBCLASS_DB !== 'undefined') {
      const match = Object.values(state.feats).flat().some(ff => {
        if (!ff?.choice) return false;
        return matchSub(SUBCLASS_DB.find(s => s.id === ff.choice));
      });
      if (match) return true;
    }
    return false;
  }
  // OR 조건: {or:[...]}
  if (cond.or) {
    return cond.or.some(sub => _checkOnePrereq(sub));
  }
  return true; // 알 수 없는 조건 → 통과
}

// ── PREREQ_GROUPS row → _checkOnePrereq 입력 객체로 변환 (v528~) ──
function _rowToCond(r) {
  const t = r.type;
  if (['str','dex','con','int','wis','cha'].includes(t)) {
    return { ability: t, min: parseInt(r.value) || 0 };
  }
  if (t === 'perception') return { perception: parseInt(r.value) || 0 };
  if (t === 'lore')       return { lore: parseInt(r.value) || 0 };
  if (t === 'feat')       return { feat: r.value };
  if (t === 'ancestry')   return { ancestry: r.value };
  if (t === 'heritage')   return { heritage: r.value };
  if (t === 'subclass')   return { subclass: r.value };
  if (t === 'vision')     return { vision: r.value };
  if (t === 'divine_font') return { divineFont: r.value };
  // 기본: SKILLS.id 외래키 (기술 숙련도)
  return { skill: t, rank: parseInt(r.value) || 0 };
}

// ── 전제조건 체크 (PREREQ_GROUPS 우선, 텍스트 폴백) — v528~ ──
function _checkPrereqs(feat) {
  if (feat.prereq_group_id && typeof PREREQ_GROUPS !== 'undefined') {
    const rows = getPrereqRows(feat.prereq_group_id);
    if (rows.length > 0) {
      const andRows = rows.filter(r => r.logic === 'and');
      const orRows  = rows.filter(r => r.logic === 'or');
      if (!andRows.every(r => _checkOnePrereq(_rowToCond(r)))) return false;
      if (orRows.length > 0 && !orRows.some(r => _checkOnePrereq(_rowToCond(r)))) return false;
      return true;
    }
  }
  // FVTT 파싱 구조화 conds(prereqs_db.js) — 기계판정 가능한 조건만 검사.
  // 내러티브 조건("100살 이상" 등 미파싱)은 conds에 미포함 = 자동 달성(미달 안내 없음).
  const _slug = feat && (feat.id || feat.slug);
  if (_slug && typeof PREREQ_STRUCT !== 'undefined' && PREREQ_STRUCT[_slug]) {
    return PREREQ_STRUCT[_slug].every(c => _checkOnePrereq(c));
  }
  // 구조화 없음(순수 내러티브/조건없음) → 항상 달성.
  // (구 텍스트 정규식 폴백 _checkPrereqsText은 내러티브 오판이 많아 미사용 — 차후 복구용으로 함수는 보존)
  return true;
}

// 선행조건 미충족 경고 배너(기계 conds 기반, _checkPrereqs). v0.117~:
//   읽는 선행 '문구'는 설명(desc)에서 관리 — FVTT 영어 원문(system.prerequisites)은 표시하지 않음.
//   데이터(conds)는 판정만 담당. 미충족일 때만 배너 반환, 충족/조건없음이면 ''.
function _prereqWarnBanner(feat) {
  let met = true;
  try { met = _checkPrereqs(feat); } catch(e) {}
  if (met) return '';
  return `<div style="background:#f4433620;border:1px solid #f44336;border-radius:4px;padding:6px 10px;margin-bottom:6px;color:#f44336;font-size:11px;font-weight:600;">⚠ 선행 조건이 충족되지 않았습니다</div>`;
}

// ── 텍스트 기반 전제조건 체크 (폴백) ──
function _checkPrereqsText(prereqStr) {
  if (!prereqStr) return true;
  const prereq = prereqStr.split(/(?<=\.)\s+/)[0].replace(/\.$/,'').trim();
  if (!prereq) return true;

  const learnedFeats = new Set();
  Object.values(state.feats).forEach(arr => arr.forEach(f => {
    if (f.name) {
      learnedFeats.add(f.name.split(' (')[0].trim());
      const enM = f.name.match(/\(([^)]+)\)$/);
      if (enM) learnedFeats.add(enM[1].trim());
    }
  }));

  const conditions = prereq.replace(/;\s*/g, ', ').split(/,\s*/);
  for (const cond of conditions) {
    const c = cond.trim();
    if (!c) continue;
    if (c.includes(' 또는 ')) {
      const orParts = c.split(/\s+또는\s+/);
      const anyPass = orParts.some(part => _checkPrereqsText(part.trim()));
      if (!anyPass) return false;
      continue;
    }
    // 기술 숙련도
    const skillRankMatch = c.match(/^(.+?)\s+(숙련|전문가|달인|전설)$/);
    if (skillRankMatch) {
      const name = skillRankMatch[1].replace(/에$/, '');
      const rankMap = {'숙련':2,'전문가':4,'달인':6,'전설':8};
      const reqRank = rankMap[skillRankMatch[2]] || 2;
      if (name === '지각') { if (parseInt(document.getElementById('prof-perc')?.value||0) < reqRank) return false; continue; }
      const sk = (typeof SKILLS !== 'undefined') ? SKILLS.find(s => s.name === skillRankMatch[1] || s.name === name) : null;
      if (sk && parseInt(document.getElementById('sk-prof-'+sk.id)?.value||0) < reqRank) return false;
      continue;
    }
    // 능력치
    const attrMatch = c.match(/^(근력|민첩|건강|지능|지혜|매력)\s*\+(\d+)$/);
    if (attrMatch) {
      const attrMap = {'근력':'str','민첩':'dex','건강':'con','지능':'int','지혜':'wis','매력':'cha'};
      if (getMod(attrMap[attrMatch[1]]) < parseInt(attrMatch[2])) return false;
      continue;
    }
    // 시야 — prereq 텍스트는 한글 또는 enum 양쪽 허용 (v526~)
    {
      // c 토큰을 enum으로 정규화
      const visionId = (c === '암시야' || c === 'darkvision') ? 'darkvision'
                     : (c === '저광 시야' || c === 'low-light') ? 'low-light'
                     : (c === '상위 암시야' || c === 'greater-darkvision') ? 'greater-darkvision'
                     : null;
      if (visionId) {
        const curVision = state.vision || state.selectedAncestry?.vision || 'none';
        if ((VISION_RANK[curVision]||0) < (VISION_RANK[visionId]||0)) return false;
        continue;
      }
    }
    // 혈통/유산/서브클래스/재주 — 기존 로직 유지
    if (state.selectedAncestry?.traits?.includes(c)) continue;
    if (getHeritageEffects(state.selectedHeritage).extraFeats?.includes(c)) continue;
    if (nameMatches(c, state.selectedHeritage)) continue;
    if (state.selectedSubclass) {
      const sub = state.selectedSubclass;
      if (nameMatches(c, sub)) continue;
      if (sub.subclass_type && c === sub.name_ko + ' ' + sub.subclass_type) continue;
    }
    if (/\d+레벨/.test(c)) continue;
    if (learnedFeats.has(c)) continue;
    {
      const found = getFeat(c);
      if (found && (learnedFeats.has(found.name_ko) || learnedFeats.has(found.name_en))) continue;
    }
    if (c === '주문시전 클래스 특성') { if (!state.selectedClass?.tradition) return false; continue; }
    if (c.includes('원천') || c.includes('동물') || c.includes('사역마')) continue;
    if (c.includes('주문')) { if (!state.selectedClass?.tradition) return false; continue; }
    return false;
  }
  return true;
}

// 헌신 재주 특수 조건: 자기 클래스 헌신 불가 + 기존 헌신이 있으면 해당 원형 비헌신 재주 2개 이상 필요
function canTakeDedication(f) {
  if (!featHasTrait(f, 'dedication', '헌신')) return true;
  // 자기 클래스 헌신 차단: 헌신 재주 slug = "<class>-dedication" (name_en 파싱 대신 slug)
  if (featHasTrait(f, 'multiclass', '멀티클래스') && state.selectedClass && f.id === state.selectedClass.id + '-dedication') return false;
  // 이미 보유한 헌신 재주 목록
  const allFeats = Object.values(state.feats).flat().filter(ff => ff?.name);
  const ownedDedications = allFeats.filter(ff => {
    const nameKo = ff.name.split(' (')[0].trim();
    const dbEntry = getFeat(nameKo);
    return featHasTrait(dbEntry, 'dedication', '헌신');
  });
  if (ownedDedications.length === 0) return true; // 첫 헌신은 자유

  // 각 보유 헌신에 대해: 해당 원형의 비헌신 재주 2개 이상 있는지 확인
  for (const ded of ownedDedications) {
    const dedNameKo = ded.name.split(' (')[0].trim();
    // 해당 원형의 비헌신 재주 수 (같은 원형 = name_ko에 같은 클래스명 포함)
    const classWord = dedNameKo.replace(' 헌신', '');
    const archFeats = allFeats.filter(ff => {
      if (ff.name === ded.name) return false; // 헌신 자체 제외
      const fNameKo = ff.name.split(' (')[0].trim();
      const fDb = getFeat(fNameKo);
      return fDb?.category === 'archetype' && fDb?.prerequisites?.includes(classWord);
    });
    if (archFeats.length < 2) return false;
  }
  return true;
}

function filterFeats() {
  if (typeof _allFeats !== 'function') return [];
  const q = document.getElementById('modal-search')?.value.toLowerCase()||'';
  const fromGrowth = !!growthPendingKey;

  // 성장 빌더에서 호출 시: growthPendingFeatType + growthPendingLevel 기준
  if (fromGrowth) {
    const ft = growthPendingFeatType;
    const maxLv = growthPendingLevel || getLevel();
    let cat = ft;
    // class → 선택된 클래스 id
    if (ft === 'class' && state.selectedClass) cat = state.selectedClass.id;

    // 혈통 재주용 traits 사전 구성 (filter 밖에서 1번만)
    let _ancestryTraits = null;
    if (ft === 'ancestry' && state.selectedAncestry) {
      _ancestryTraits = [...(state.selectedAncestry.traits || [])];
      const _hExtra = getHeritageEffects(state.selectedHeritage).extraFeats;
      if (_hExtra) _ancestryTraits.push(..._hExtra);
      if (state._fb?.adoptedAncestries) _ancestryTraits.push(...state._fb.adoptedAncestries);
      Object.values(state.feats).flat().forEach(ff => {
        if (ff && featSlug(ff) === 'adopted-ancestry' && ff.choice) {
          const t = ANCESTRY_NAME_MAP[ff.choice] || ff.choice;
          if (!_ancestryTraits.includes(t)) _ancestryTraits.push(t);
        }
      });
    }

    // 이미 배운 재주 이름·slug 수집 (중복 방지 — 전 카테고리, _auto 포함)
    // name(한글명 표기) + id/slug 3중 매칭 — 이름 표기 불일치(예 반격/반응)에도 견고
    // ★ 편집 중인 슬롯의 현재 재주는 제외 → 목록에 남아 하이라이트/재선택 가능
    //   (예: 돌진 슬롯을 다시 누르면 돌진이 목록에 그대로 보이고 하이라이트됨)
    const _editName = state.growth && state.growth[growthPendingLevel] && state.growth[growthPendingLevel][growthPendingKey];
    const _editSlug = _editName && typeof featSlug === 'function' ? featSlug(_editName) : null;
    const _learnedNames = new Set();
    const _learnedIds = new Set();
    Object.values(state.feats).flat().forEach(ff => {
      if (!ff) return;
      if (_editSlug && typeof featSlug === 'function' && featSlug(ff) === _editSlug && ff.level === growthPendingLevel) return;
      if (ff.name) _learnedNames.add(ff.name);
      if (ff.id) _learnedIds.add(ff.id);
    });

    return _allFeats().filter(f => {
      if (!f) return false;
      // 자동 부여(클래스/혈통 특성 등, acquisition='auto')는 선택 불가 재주 — 선택 모달에서 항상 제외.
      // 예: 반응 타격(Reactive Strike)·전설의 전사(Warrior of Legend)는 파이터 선택 시 자동 습득되는 특성.
      if (f.acquisition === 'auto') return false;
      if (q && !f.name_ko.includes(q) && !(f.name_en||'').toLowerCase().includes(q) && !(f.summary||'').includes(q)) return false;
      if (f.feat_level > maxLv) return false;
      // 전제조건 미달이어도 목록에 노출 (선택 시 경고 표시)
      // 이미 배운 재주 중복 방지 (repeatable이면 허용) — 이름 표기 or slug 일치
      if (!f.repeatable) {
        const fullName = f.name_ko + (f.name_en ? ` (${f.name_en})` : '');
        if (_learnedNames.has(fullName)) return false;
        if (f.id && _learnedIds.has(f.id)) return false;
      }
      // 헌신 재주 특수 조건
      if (featHasTrait(f, 'dedication', '헌신') && !canTakeDedication(f)) return false;
      if (ft === 'ancestry') {
        if (f.category !== 'ancestry') return false;
        if (_ancestryTraits) {
          return f.traits && f.traits.some(t => _ancestryTraits.includes(t));
        }
        return true;
      }
      // 클래스 재주 슬롯: 해당 클래스 재주 + archetype 재주도 포함
      // ★ 소스 무관 통일: 레거시(category=classid) + FVTT(category='class' + _classSlugs 트레잇) 동일 취급
      if (ft === 'class') {
        return _featInClass(f, cat) || f.category === 'archetype';
      }
      return f.category === cat;
    });
  }

  // 일반 모달 (재주 탭에서 직접 열기)
  const cat = document.getElementById('filter-feat-cat')?.value||'';
  const lv = parseInt(document.getElementById('filter-feat-lv')?.value||0);
  const _isClassCat = cat && !['ancestry','general','skill','archetype','feature','other','class'].includes(cat);
  return _allFeats().filter(f =>
    f.acquisition !== 'auto' &&  // 자동 부여 특성은 선택 불가 → 목록 제외
    (!cat || (_isClassCat ? _featInClass(f, cat) : f.category===cat)) &&
    (!lv || f.feat_level<=lv) &&
    (!q || f.name_ko.includes(q) || (f.name_en||'').toLowerCase().includes(q) || (f.summary||'').includes(q))
  );
}

// 재주의 클래스 소속 판정 — 소스(레거시/FVTT) 무관 통일.
//   레거시: category=classid ('fighter' 등). FVTT: category='class' + _classSlugs 트레잇(다중클래스 포함).
function _featInClass(f, classId) {
  if (!f || !classId) return false;
  if (f.category === classId) return true;
  if (f._classSlugs && f._classSlugs.indexOf(classId) !== -1) return true;
  return false;
}

function filterSpells() {
  const _spells = (typeof _allSpells === 'function') ? _allSpells() : [];
  if (!_spells.length) return [];
  const q = document.getElementById('modal-search')?.value.toLowerCase()||'';
  // 위치: 후원자 전통 사용, 그 외: 클래스 전통
  const pending = typeof _spellSlotPending !== 'undefined' ? _spellSlotPending : null;
  const xcast = !!(pending && pending.xcast);   // 둘째 시전 항목(주문 시전 헌신)의 칸을 채우는 중: 그 헌신의 전통만
  const classTrad = xcast ? pending.tradition : ((castProfile() || {}).tradition || '');   // 클래스·서브클래스 또는 주문 시전 헌신의 전통
  const gPending = typeof _growthSpellPending !== 'undefined' ? _growthSpellPending : null;
  const fPending = typeof _growthFamiliarPending !== 'undefined' ? _growthFamiliarPending : null;
  let slotType = pending?.type || '';  // 'cantrip', 'known', 'focus'
  let slotRank = pending?.rank || 0;
  // growth 주문 선택 시 필터 적용
  if (!pending && gPending) {
    slotType = gPending.slotKey === 'cantrip' ? 'cantrip' : 'known';
    slotRank = gPending.rank || 0;
  }
  // 사역마 주문 습득 시 필터
  if (!pending && !gPending && fPending) {
    if (fPending.mode === 'init') {
      slotType = fPending.key === 'cantrip' ? 'cantrip' : 'known';
      slotRank = fPending.rank || 0;
    } else if (fPending.mode === 'free') {
      slotType = 'known';
      slotRank = fPending.maxRank || 0;
    }
  }

  const _deitySet = (!xcast && typeof deitySpellSlugSet === 'function') ? deitySpellSlugSet() : new Set();  // 신격 주문=전통 무관 편입(클레릭 자신의 주문에만)
  return _spells.filter(sp => {
    // 클래스 전통 필터 (any면 모두 허용). 신격 주문(Cleric Spells)은 전통 무관 편입.
    if (classTrad && classTrad !== 'any' && sp.traditions && !sp.traditions.includes(classTrad) && !_deitySet.has(sp.id)) return false;
    // 슬롯 타입별 필터
    if (slotType === 'cantrip' && !sp.is_cantrip) return false;
    if (slotType === 'focus' && !sp.is_focus) return false;
    if (slotType === 'known') {
      if (sp.is_cantrip || sp.is_focus) return false;
      // 해당 랭크 이하 주문 허용 (낮은 랭크 주문의 고양 버전으로 배울 수 있음)
      if (slotRank > 0 && sp.rank > slotRank) return false;
    }
    // 집중 주문은 재주/클래스 능력으로만 습득 — 일반 주문 선택에서 제외
    if (slotType !== 'focus' && sp.is_focus) return false;
    // 검색어
    if (q && !sp.name_ko.includes(q) && !sp.name_en.toLowerCase().includes(q)) return false;
    return true;
  });
}

function filterWeapons() {
  if (typeof PF2eEquip==='undefined' || !PF2eEquip.legacyList) return [];
  const q = document.getElementById('modal-search')?.value.toLowerCase()||'';
  const cat = document.getElementById('filter-wpn-cat')?.value||'';
  return PF2eEquip.legacyList({type:'weapon', search:q}).filter(w => !cat || w.category===cat);
}

function renderOptions(data) {
  const container = document.getElementById('modal-options');
  const detail = document.getElementById('modal-detail');
  container.innerHTML = '';
  if (detail) detail.innerHTML = '<div class="modal-detail-empty">항목을 선택하면 상세 정보가 표시됩니다.</div>';

  if (!data || !data.length) {
    container.innerHTML = '<div style="color:var(--text2);text-align:center;padding:20px;">결과 없음</div>';
    return;
  }

  // Group by rank/level for spells and feats
  const isSpell = ['spell','info'].includes(modalType) || modalType?.startsWith?.('equip');
  const isFeat = modalType === 'feat';
  let grouped = null;

  if (modalType === 'heritage') {
    // ancestry==null = 다재다능(복합) 유산(담피르·아이우바린·네피림 등) → 별도 그룹.
    // 판정은 필터(getOptionsData)와 동일한 신뢰 신호 h.ancestry 사용(effects의 versatile 플래그는 RE 형태가 제각각이라 불안정).
    // 현재 혈통에 종속된 유산을 위로, 다재다능 유산을 아래로.
    const KEY_ANC = '🧬 혈통 유산', KEY_VER = '🌟 다재다능한 유산 / 혼합 혈통';
    grouped = { [KEY_ANC]: [], [KEY_VER]: [] };
    data.forEach(item => { grouped[item.ancestry == null ? KEY_VER : KEY_ANC].push(item); });
    if (!grouped[KEY_ANC].length) delete grouped[KEY_ANC];
    if (!grouped[KEY_VER].length) delete grouped[KEY_VER];
  } else if (modalType === 'spell') {
    grouped = {};
    data.forEach(item => {
      const key = item.is_cantrip ? '캔트립' : item.is_focus ? '집중 주문' : `랭크 ${item.rank} 주문`;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(item);
    });
  } else if (isFeat) {
    // 레벨 구분선(그룹 헤더) 제거 → 플랫 정렬(사용자 지시).
    //   1순위(가장 중요): 배울 수 없는 재주(선행 미달 또는 헌신 불가)는 맨 아래.
    //   2순위: 레벨 오름차순. (배울 수 있는 재주끼리는 레벨 낮은 것부터, 배울 수 없는 것끼리도 레벨순.)
    const _cantLearn = f => {
      try {
        if ((f.prereq_group_id || f.prerequisites) && !_checkPrereqs(f)) return true;
        if (typeof canTakeDedication === 'function' && featHasTrait(f, 'dedication', '헌신') && !canTakeDedication(f)) return true;
      } catch (e) {}
      return false;
    };
    data.sort((a, b) => {
      const af = _cantLearn(a) ? 1 : 0, bf = _cantLearn(b) ? 1 : 0;
      if (af !== bf) return af - bf;                       // 배울 수 있는 것 먼저(가장 중요)
      return (a.feat_level || 0) - (b.feat_level || 0);    // 그다음 레벨 오름차순
    });
    grouped = null;   // 그룹 없이 플랫 렌더(구분선 제거)
  } else if (modalType === 'equip-browse' && !equipBrowseSubTab) {
    if (equipBrowseTab === 'all') {
      grouped = {};
      data.forEach(item => {
        const key = item.damage!==undefined?'⚔ 무기':item.hardness!==undefined?'🛡 방패':item.ac_bonus!==undefined?'🛡 방어구':'📦 장비';
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(item);
      });
    } else if (data.length > 0 && data[0].category) {
      grouped = {};
      data.forEach(item => {
        const key = item.category || '기타';
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(item);
      });
    }
  }

  function renderItem(item) {
    const row = document.createElement('div');
    const nameKo = item.name || item.name_ko || '';
    const nameEn = item.en || item.name_en || '';
    // id 우선 매칭, id 없는 모달 항목(혈통/배경 등 일부)은 name_ko 폴백
    const _matchKey = modalSelected?.id != null && item?.id != null ? 'id' : 'name_ko';
    const selected = !!modalSelected && modalSelected[_matchKey] != null && modalSelected[_matchKey] === item?.[_matchKey];
    row.className = 'opt-row' + (selected ? ' selected' : '');

    // Level/rank badge
    let levelNum = 0;
    let levelText = '';
    if (item.feat_level !== undefined) { levelNum = item.feat_level; levelText = item.feat_level; }
    else if (item.rank !== undefined) { levelNum = item.is_cantrip ? 0 : item.rank; levelText = item.is_cantrip ? 'C' : item.rank; }
    else if (modalType === 'equip-browse' && item.price && item.price !== '—') { levelNum = 0; levelText = item.price; }

    // Action icons — 행동경제 글리프는 cs_ui.getActionIcons 단일 소스로(코드 1/2/3/reaction/free + 한글텍스트 + 범위).
    //   (구: 동일 로직 if-체인 중복. FVTT 재주 actions는 숫자라 getActionIcons가 String()로 안전 처리)
    const actionsHtml = (typeof getActionIcons === 'function') ? getActionIcons(item.actions) : (item.actions ? String(item.actions) : '');
    // 재주는 이름 옆 행동비용 글리프(featCostGlyph)로 통일 — 빌더 슬롯(growthFeatSlotHTML)과 동일 파생.
    //   (재주 자체 actionType 우선 → passive면 동일 슬러그 행동 카탈로그 비용 폴백. 원칙#1 단일 소스.)
    const _isFeatRow = modalType === 'feat';
    const _featGlyph = (_isFeatRow && typeof featCostGlyph === 'function') ? featCostGlyph(item, item.id || item.slug) : '';

    // 전제조건 미달 체크
    let prereqFail = false;
    try { prereqFail = item.feat_level !== undefined && (item.prereq_group_id || item.prerequisites) && !_checkPrereqs(item); } catch(e) {}

    const rClass = `r${Math.min(levelNum, 10)}`;
    // FVTT 아이콘: modalType→scope 매핑 (없으면 📄)
    const _scope = {spell:'spell',feat:'feat',heritage:'heritage',ancestry:'ancestry',background:'background',deity:'deity',class:'class'}[modalType]
      || ((modalType||'').startsWith('equip') ? 'equipment' : null);
    const _ico = _scope && typeof iconImg === 'function' ? iconImg(_scope, item) : '';
    row.innerHTML = `
      ${_ico ? `<div class="opt-row-icon" style="background:none;">${_ico}</div>` : '<div class="opt-row-icon">📄</div>'}
      <span class="opt-row-name" ${prereqFail ? 'style="opacity:0.5;"' : ''}>${nameKo}${_featGlyph}</span>
      ${prereqFail ? '<span style="font-size:10px;color:#f44336;flex-shrink:0;" title="선행 조건 미충족">⚠</span>' : ''}
      ${(!_isFeatRow && actionsHtml) ? `<span class="opt-row-actions">${actionsHtml}</span>` : ''}
      ${levelText !== '' ? (
        (modalType === 'equip-browse' && item.price && item.price !== '—')
          ? `<span class="opt-row-price">${typeof priceWithIcons==='function'?priceWithIcons(item.price,14):levelText}</span>`
          : `<span class="opt-row-level ${rClass}">${levelText}</span>`
      ) : ''}`;

    row.onclick = () => selectOption(item, row);
    return row;
  }

  if (grouped) {
    for (const [section, items] of Object.entries(grouped)) {
      const header = document.createElement('div');
      header.className = 'opt-section-header';
      header.textContent = section;
      container.appendChild(header);
      items.forEach(item => container.appendChild(renderItem(item)));
    }
  } else {
    data.forEach(item => container.appendChild(renderItem(item)));
  }
}

function selectOption(item, row) {
  modalSelected = item;

  // Mobile accordion mode (≤700px)
  if (window.innerWidth <= 900) {
    // Toggle: if same row already expanded, collapse it
    const existing = row?.nextElementSibling;
    if (existing && existing.classList.contains('opt-row-detail') && existing.classList.contains('open')) {
      existing.classList.remove('open');
      row.classList.remove('expanded');
      modalSelected = null;
      return;
    }
    // Collapse all others
    document.querySelectorAll('.opt-row-detail.open').forEach(d => d.classList.remove('open'));
    document.querySelectorAll('.opt-row.expanded').forEach(r => r.classList.remove('expanded'));
    // Build detail HTML
    let detailHtml = '';
    if (modalType === 'equip-browse' || modalType === 'formula-pick') {
      const i = item;
      const p = i.price && i.price !== '—' ? `<div style="display:flex;align-items:center;gap:4px;"><strong>가격:</strong> ${typeof priceWithIcons==='function'?priceWithIcons(i.price,16):i.price}</div>` : '';
      const b = `<div><strong>부피:</strong> ${i.bulk==='L'?'L':i.bulk==='—'?'—':i.bulk}</div>`;
      const d = i.damage ? `<div><strong>피해:</strong> ${i.damage}</div>` : '';
      const ac = i.ac_bonus!==undefined ? `<div><strong>AC:</strong> +${i.ac_bonus}</div>` : '';
      const traits = (i.traits||[]).length ? `<div style="margin-top:4px;">${i.traits.map(t=>traitTag(t)).join(' ')}</div>` : '';
      // 설명(desc) — 데스크톱 showEquipDetail과 동일하게 모바일 아코디언에도 표시 (누락 버그 수정)
      let _descRaw = i.desc || i._desc || (i._runeData && i._runeData.desc) || '';
      let _descHtml = '';
      if (_descRaw) {
        if (typeof PF2eData !== 'undefined' && PF2eData.enrichDesc) { try { _descRaw = PF2eData.enrichDesc(_descRaw); } catch (e) {} }
        const _rendered = (typeof resolveDescRefs === 'function') ? resolveDescRefs(_descRaw) : _descRaw;
        _descHtml = `<div class="opt-row-desc" style="margin-top:8px;font-size:12px;line-height:1.6;border-top:1px solid var(--border);padding-top:8px;">${_rendered}</div>`;
      }
      detailHtml = `${p}${b}${d}${ac}${traits}${_descHtml}
        <div style="display:flex;gap:6px;margin-top:8px;">
          ${modalType === 'formula-pick'
            ? `<button onclick="recordFormula('${(item.name_ko||item.name||'').replace(/'/g,"\\\\'")}')" style="flex:1;padding:8px;background:var(--accent-bg);border:1px solid var(--accent);border-radius:4px;color:var(--accent);cursor:pointer;">📜 제조법 기록</button>`
            : `<button class="btn-give" onclick="equipBrowseGive()" style="flex:1;padding:8px;background:var(--bg4);border:1px solid var(--border2);border-radius:4px;color:var(--text);cursor:pointer;">획득</button>
               <button class="btn-buy" onclick="equipBrowseBuy()" style="flex:1;padding:8px;background:var(--accent-bg);border:1px solid var(--accent);border-radius:4px;color:var(--accent);cursor:pointer;">구매</button>`}
        </div>`;
    } else if ((modalType === 'class' || modalType === 'background' || modalType === 'ancestry') && _buildInitialChoicesUI) {
      // _buildInitialChoicesUI는 선택 UI가 없어도(빈 '') _modalChoices를 세팅. 데스크톱 showItemDetail과 동일하게
      // 빈 choicesHtml이어도 스탯블록·설명을 렌더한다(모바일에서 종족/클래스/배경 정보가 안 뜨던 버그 수정).
      const choicesHtml = _buildInitialChoicesUI(modalType, item);
      const shortDesc = modalType === 'background'
        ? (item.desc || '').replace(/\s*속성 증강:.*$/, '')
        : (item.desc || '').split('<br><strong>')[0];
      const ancStatBlock = (modalType === 'ancestry' && typeof _ancestryStatBlockHtml === 'function')
        ? _ancestryStatBlockHtml(item) : '';
      const clsStatBlock = (modalType === 'class' && typeof _classStatBlockHtml === 'function')
        ? _classStatBlockHtml(item) : '';
      const ancTraits = (modalType === 'ancestry') ? (item.traits || []).map(t => traitTag(t)).join('') : '';
      detailHtml = `${ancTraits ? '<div style="margin-bottom:6px;">' + ancTraits + '</div>' : ''}
        <div style="font-size:12px;line-height:1.7;color:var(--text2);margin-bottom:8px;">${shortDesc}</div>
        ${ancStatBlock}
        ${clsStatBlock}
        ${choicesHtml}
        <button id="modal-confirm-choice" onclick="confirmModal()" disabled
          style="width:100%;margin-top:10px;padding:10px;background:var(--bg4);color:var(--text2);border:1px solid var(--border);border-radius:4px;font-size:13px;font-weight:600;cursor:not-allowed;">
          모든 항목을 선택하세요
        </button>`;
    } else {
      const nameKo = item.name || item.name_ko || '';
      let mDesc = item.desc || item.summary || '';
      let tags = '';
      if (item.feat_level !== undefined) {
        const mfTraits = (item.traits||[]).map(t2=>traitTag(t2)).join('');
        tags = `<div style="margin-bottom:4px;"><span class="tag-meta">${item.feat_level}레벨</span> <span class="tag-meta">${_catKo[item.category]||item.category||''}</span></div>${mfTraits?'<div style="margin-bottom:6px;">'+mfTraits+'</div>':''}`;
        // 선행 문구는 설명(desc)에서 관리 — 영어 원문 미표시. 기계 conds 미충족 시 경고 배너만 앞에 붙임.
        mDesc = _prereqWarnBanner(item) + (mDesc || '');
      }
      else if (item.rank !== undefined) tags = `<span class="tag-meta">${item.is_cantrip?'캔트립':'랭크 '+item.rank}</span>`;
      else if (item.damage) tags = `<span class="tag-meta">${item.damage}</span> <span class="tag-meta">가격: ${item.price?(typeof priceWithIcons==='function'?priceWithIcons(item.price):item.price):'-'}</span>`;
      else if (item.ac_bonus !== undefined) tags = `<span class="tag-meta">AC+${item.ac_bonus}</span>`;
      const mSpellNotes = (item.rank !== undefined && typeof getSpellFeatNotes === 'function') ? getSpellFeatNotes(item.name||item.name_ko||'') : '';
      const mFeatChoiceUI = (modalType === 'feat' && typeof _buildFeatModalChoiceUI === 'function') ? _buildFeatModalChoiceUI(item) : '';
      detailHtml = `${tags?'<div style="margin-bottom:6px;">'+tags+'</div>':''}
        <div style="font-size:12px;line-height:1.6;">${formatDescActions(mDesc, item)}${mSpellNotes}${_buildFeatActionCard(item)}</div>${mFeatChoiceUI}`;
    }
    // Insert or reuse detail div after row
    if (row) {
      row.classList.add('expanded');
      let detailDiv = row.nextElementSibling;
      if (!detailDiv || !detailDiv.classList.contains('opt-row-detail')) {
        detailDiv = document.createElement('div');
        detailDiv.className = 'opt-row-detail';
        row.after(detailDiv);
      }
      detailDiv.innerHTML = detailHtml;
      detailDiv.classList.add('open');
      // 초기 선택 UI: 이전 값 복원 + 검증 트리거
      if (typeof _restoreInitialChoicesUI === 'function') setTimeout(_restoreInitialChoicesUI, 0);
      // Confirm button for non-equip modals (초기 선택 UI가 있으면 자체 버튼 사용)
      const hasInitChoices = document.getElementById('modal-confirm-choice');
      if (!hasInitChoices && modalType !== 'equip-browse' && modalType !== 'deity-pick' && modalType !== 'sanct-pick' && modalType !== 'font-pick') {
        const confirmBtn = document.createElement('button');
        confirmBtn.textContent = '선택';
        confirmBtn.style.cssText = 'width:100%;margin-top:8px;padding:10px;background:var(--accent);color:#fff;border:none;border-radius:4px;font-size:13px;font-weight:600;cursor:pointer;';
        confirmBtn.onclick = () => confirmModal();
        detailDiv.appendChild(confirmBtn);
      }
    }
    return;
  }

  // Desktop: standard behavior
  document.querySelectorAll('.opt-row').forEach(c => c.classList.remove('selected'));
  if (row) row.classList.add('selected');
  if (modalType === 'equip-browse' || modalType === 'formula-pick') showEquipDetail(item);
  else showItemDetail(item);
}

// 설명 텍스트에서 행동 블록([반응], [1행동] 등)을 행동 탭과 완전히 동일한 카드로 변환
// 재주가 행동인 경우 행동 카드 생성
function _buildFeatActionCard(item) {
  if (!item) return '';
  const summ = item.summary || item.desc || '';
  const costMatch = summ.match(/^\[(반응|1행동|2행동|3행동|자유 행동)\]/);
  if (!costMatch) return '';
  const costMap = {'반응':'reaction','1행동':'1','2행동':'2','3행동':'3','자유 행동':'free'};
  const costKey = costMap[costMatch[1]] || '1';
  let rawDesc = (item.desc||item.summary||'').replace(/^\[(?:반응|1행동|2행동|3행동|자유 행동)\]\s*/, '');
  rawDesc = _stripTraitLine(rawDesc);
  const desc = typeof resolveDescRefs==='function' ? resolveDescRefs(rawDesc) : rawDesc;
  // 카드 렌더는 단일 정본 _buildActionCard로 위임(원칙#1) — 비용/이름/트레잇/요약 처리 일원화.
  return _buildActionCard(costKey, item.name_ko||item.name||'', item.name_en||item.en||'', item.traits||[], desc);
}

function formatDescActions(text, item) {
  if (!text) return text;
  // desc 동적 참조 해석
  if (typeof resolveDescRefs === 'function') text = resolveDescRefs(text);
  const actionCostRe = /\[(?:반응|1행동|2행동|3행동|자유 행동)\]/;
  if (!actionCostRe.test(text)) return text;

  const costToKey = {'[반응]':'reaction','[1행동]':'1','[2행동]':'2','[3행동]':'3','[자유 행동]':'free'};

  // [행동] 위치를 찾고, 앞뒤를 분리
  const idx = text.search(actionCostRe);
  const before = text.substring(0, idx);

  // [행동] 앞에서 행동 이름 시작점 찾기 — 마지막 ". " 또는 "<br>" 또는 텍스트 시작
  let splitAt = 0;
  const lastDot = before.lastIndexOf('. ');
  const lastBr = before.lastIndexOf('<br>');
  if (lastDot >= 0 || lastBr >= 0) {
    if (lastDot > lastBr) splitAt = lastDot + 2;
    else splitAt = lastBr + 4;
  }

  const prefixText = text.substring(0, splitAt).trim();
  const actionPart = text.substring(splitAt).trim();

  // 파싱: "이름(English) [행동] 나머지" 또는 "이름 [행동] 나머지" 또는 "[행동] 나머지"
  const m = actionPart.match(/^(?:([\s\S]*?)\s+)?(\[(?:반응|1행동|2행동|3행동|자유 행동)\])\s*([\s\S]*)$/);
  if (!m) return text;

  let rawName = (m[1] || '').trim();
  const costPart = m[2];
  const restText = (m[3] || '').trim();
  const costKey = costToKey[costPart] || '1';

  // 이름에서 한국어 이름과 (영문) 분리
  let nameKo = rawName.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const enMatch = rawName.match(/\(([^)]+)\)\s*$/);
  let nameEn = enMatch ? enMatch[1] : '';

  // "~를 얻어" 등 불필요 접미사 제거
  nameKo = nameKo.replace(/을$|를$/, '').trim();

  // ACTION_DB에 등록된 행동이면 DB 데이터를 그대로 사용
  if (nameKo) {
    const dbAction = getAction(nameKo) || (nameEn ? getAction(nameEn) : null);
    if (dbAction) {
      return (prefixText ? prefixText + '<br>' : '') +
        _buildActionCard(dbAction.cost, dbAction.name_ko, dbAction.name_en, dbAction.traits||[], dbAction.summary);
    }
  }

  // DB에 없으면 파싱된 데이터로 카드 생성
  // 이름이 없으면 item(재주/유산)의 이름 사용
  if (!nameKo && item) {
    nameKo = item.name_ko || item.name || '';
    nameEn = nameEn || item.name_en || item.en || '';
  }
  const itemTraits = (!nameKo && item?.traits) ? item.traits : [];
  return (prefixText ? prefixText + '<br>' : '') +
    _buildActionCard(costKey, nameKo, nameEn, itemTraits, restText);
}

// summary 본문 맨 앞에 박혀 있는 "특성: ..." 텍스트 줄 제거 (칩으로 일원화).
// ACTION_DB 등 일부 summary가 `<strong>특성:</strong> 이동<br>...` 형태로 시작.
function _stripTraitLine(s) {
  return (s || '').replace(/^\s*<strong>특성:<\/strong>[^<]*(?:<br>\s*)+/, '');
}

function _buildActionCard(costKey, nameKo, nameEn, traits, summary) {
  const costIcon = getActionCostIcon(costKey);
  const traitsHtml = (traits||[]).map(t => typeof traitTag==='function' ? traitTag(t) : `<span class="tag">${t}</span>`).join('');
  summary = _stripTraitLine(summary);
  return `<div class="action-card" style="margin:8px 0;max-width:320px;">
    <div class="action-card-head">
      <span class="action-cost">${costIcon}</span>
      <div style="flex:1;min-width:0;">
        ${nameKo ? `<div class="action-name-ko">${nameKo}</div>` : ''}
        ${nameEn ? `<div class="action-name-en">${nameEn}</div>` : ''}
      </div>
    </div>
    ${traitsHtml ? `<div class="action-traits">${traitsHtml}</div>` : ''}
    <div class="action-summary">${summary}</div>
  </div>`;
}

function showItemDetail(item) {
  const detail = document.getElementById('modal-detail');
  if (!detail) return;

  const nameKo = item.name || item.name_ko || '';
  const nameEn = item.en || item.name_en || '';
  let desc = item.desc || item.summary || '';

  let tags = '';
  if (item.feat_level !== undefined) {
    const traitsHtml = (item.traits||[]).map(t=>traitTag(t)).join('');
    tags = `<div style="margin-bottom:4px;"><span class="tag-meta">${item.feat_level}레벨</span> <span class="tag-meta">${_catKo[item.category]||item.category||''}</span></div>${traitsHtml?'<div style="margin-bottom:6px;">'+traitsHtml+'</div>':''}`;
    // 선행 문구는 설명(desc)에서 관리 — 영어 원문 미표시. 기계 conds 미충족 시 경고 배너만 앞에 붙임.
    desc = _prereqWarnBanner(item) + (desc || '');
  } else if (item.rank !== undefined) {
    const rankStr = item.is_cantrip?'캔트립':item.is_focus?'집중':`랭크 ${item.rank}`;
    const spTraits = [...(item.traditions||[]),...(item.traits||[])].map(t=>traitTag(t)).join('');
    tags = `<div style="margin-bottom:4px;"><span class="tag-meta">${rankStr}</span> <span class="spell-actions">${item.actions||''}</span></div>${spTraits?'<div style="margin-bottom:6px;">'+spTraits+'</div>':''}`;
    // 주문 메타 필드 구조화 (공용 정본 _spellMetaHtml/_stripSpellMetaFromDesc — cs_calc.js)
    const spellMeta = (typeof _spellMetaHtml === 'function') ? _spellMetaHtml(item) : '';
    desc = ((typeof _stripSpellMetaFromDesc === 'function') ? _stripSpellMetaFromDesc(desc) : desc);
    desc = spellMeta + desc;
  } else if (item.damage !== undefined) {
    const wpTraits = (item.traits||[]).map(t=>traitTag(t)).join('');
    tags = `<div style="margin-bottom:4px;"><span class="tag-meta">${item.damage||''}</span> <span class="tag-meta">${item.category||''}</span> <span class="tag-meta">가격: ${item.price?(typeof priceWithIcons==='function'?priceWithIcons(item.price):item.price):'-'}</span></div>${wpTraits?'<div style="margin-bottom:6px;">'+wpTraits+'</div>':''}`;
  } else if (item.ac_bonus !== undefined) {
    tags = `<div style="margin-bottom:4px;"><span class="tag-meta">AC+${item.ac_bonus}</span> <span class="tag-meta">${item.category||''}</span>
            ${item.dex_cap!==null&&item.dex_cap!==undefined?`<span class="tag-meta">DEX상한: ${item.dex_cap}</span>`:''}
            ${item.hardness!==undefined?`<span class="tag-meta">경도: ${item.hardness}</span>`:''}
            ${item.hp!==undefined&&item.bt!==undefined?`<span class="tag-meta">HP: ${item.hp} (BT: ${item.bt})</span>`:''}
            ${item.speed_penalty?`<span class="tag-meta" style="color:var(--red-light);">속도: ${item.speed_penalty}</span>`:''}
            <span class="tag-meta">가격: ${item.price?(typeof priceWithIcons==='function'?priceWithIcons(item.price):item.price):'-'}</span></div>`;
  } else if (item.hp !== undefined && item.key_attrs !== undefined) {
    // 클래스 — HP/핵심능력치/주문은 아래 스탯블록(_classStatBlockHtml)이 표시하므로 상단 칩은 생략.
    tags = '';
  } else if (item.boosts !== undefined && item.flaws !== undefined && item.size !== undefined) {
    // ANCESTRIES (혈통) — 상단은 트레잇 칩만(스탯블록: HP/크기/속도/부스트/결함/언어/특수는 _ancestryStatBlockHtml).
    const ancTraits = (item.traits || []).map(t => traitTag(t)).join('');
    tags = ancTraits ? `<div style="margin-bottom:2px;">${ancTraits}</div>` : '';
  } else if (item.subclass_type) {
    tags = `<span class="tag hl">${item.subclass_type}</span>`;
  }

  // ── 클래스/배경/혈통: 초기 선택 UI 포함 상세 패널 ──
  if ((modalType === 'class' || modalType === 'background' || modalType === 'ancestry') && _buildInitialChoicesUI) {
    const choicesHtml = _buildInitialChoicesUI(modalType, item);
    // 혈통·클래스·배경은 선택 UI가 없어도(빈 choicesHtml) 본문/스탯블록 + 확정 버튼을 렌더한다.
    if (choicesHtml || modalType === 'ancestry' || modalType === 'class' || modalType === 'background') {
      const shortDesc = modalType === 'background'
        ? (item.desc || '').replace(/\s*속성 증강:.*$/, '')
        : (item.desc || '').split('<br><strong>')[0]; // 첫 단락만
      // 혈통: 스크린샷식 구조화 스탯블록(생명점/크기/이동/보너스·결함/언어/특수/출처) — flavor 아래.
      const ancStatBlock = (modalType === 'ancestry' && typeof _ancestryStatBlockHtml === 'function')
        ? _ancestryStatBlockHtml(item) : '';
      // 클래스: 룰북식 스탯블록(핵심능력치/생명점/지각/내성/기술/공격/방어/클래스DC/주문) — flavor 아래, 진행표 위.
      const clsStatBlock = (modalType === 'class' && typeof _classStatBlockHtml === 'function')
        ? _classStatBlockHtml(item) : '';
      detail.innerHTML = `
        <div class="modal-detail-back" onclick="document.getElementById('modal-body').classList.remove('detail-open')">← 목록으로</div>
        <div class="modal-detail-title">${nameKo}</div>
        <div class="modal-detail-en">${nameEn}</div>
        <div class="modal-detail-tags">${tags}</div>
        <hr style="border:none;border-top:1px solid var(--border);margin:0 0 10px 0;">
        <div style="font-size:12px;line-height:1.7;color:var(--text2);margin-bottom:10px;">${shortDesc}</div>
        ${ancStatBlock}
        ${clsStatBlock}
        ${choicesHtml}
        <button id="modal-confirm-choice" onclick="confirmModal()" disabled
          style="width:100%;margin-top:14px;padding:10px;background:var(--bg4);color:var(--text2);border:1px solid var(--border);border-radius:4px;font-size:13px;font-weight:600;cursor:not-allowed;">
          모든 항목을 선택하세요
        </button>`;
      setTimeout(_restoreInitialChoicesUI, 0);
      return;
    }
  }

  // 주문에 재주 효과 노트 추가
  const spellNotes = (item.rank !== undefined && typeof getSpellFeatNotes === 'function') ? getSpellFeatNotes(nameKo) : '';
  // 재주: 인라인 choice UI(지식/기술 등, 배경과 동일 방식) — 상세 패널에서 바로 입력
  const featChoiceUI = (modalType === 'feat' && typeof _buildFeatModalChoiceUI === 'function') ? _buildFeatModalChoiceUI(item) : '';
  detail.innerHTML = `
    <div class="modal-detail-back" onclick="document.getElementById('modal-body').classList.remove('detail-open')">← 목록으로</div>
    <div class="modal-detail-title">${nameKo}</div>
    <div class="modal-detail-en">${nameEn}</div>
    <div class="modal-detail-tags">${tags}</div>
    <hr style="border:none;border-top:1px solid var(--border);margin:0 0 10px 0;">
    <div class="modal-detail-desc">${formatDescActions(desc, item)}${spellNotes}${_buildFeatActionCard(item)}</div>
    ${featChoiceUI}`;
}

function filterOptions() {
  if (modalType === 'equip-browse' || modalType === 'formula-pick') { renderEquipBrowseItems(); return; }
  if (modalType === 'learn-spells') { if (typeof _refreshLearnSpellsList === 'function') _refreshLearnSpellsList(); return; }
  if (_choiceCfg && modalType === (_choiceCfg.modalType || 'choice-pick')) { _filterChoiceRows(); return; }   // 공용 고르는 창
  renderOptions(getOptionsData(modalType));
}

// ═══════════════════════════════════════════════
// ═══════════════════════════════════════════════
//  INITIAL CHOICES UI (class/background/ancestry 모달 내 선택)
// ═══════════════════════════════════════════════

// 임시 저장: 모달 내 선택값 (confirmModal 시 state에 반영)
var _modalChoices = {};

function _buildInitialChoicesUI(type, item) {
  _modalChoices = {};
  if (type === 'class') return _buildClassChoicesUI(item);
  if (type === 'background') return _buildBackgroundChoicesUI(item);
  if (type === 'ancestry') return _buildAncestryChoicesUI(item);
  return '';
}

// ── 드롭다운 빌더 헬퍼 ──
var _selStyle = 'width:100%;padding:6px 8px;background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:4px;font-size:12px;';
function _choiceDropdown(id, label, options, disabled, selected) {
  const disAttr = disabled ? 'disabled' : '';
  const disStyle = disabled ? 'opacity:0.6;' : '';
  let html = `<select id="${id}" ${disAttr} onchange="_onInitialChoiceChange()" style="${_selStyle}${disStyle}">`;
  if (!disabled && !selected) html += `<option value="">— 선택 —</option>`;
  options.forEach(o => {
    const val = typeof o === 'object' ? o.value : o;
    const lbl = typeof o === 'object' ? o.label : o;
    const sel = (selected === val || (disabled && options.length === 1)) ? ' selected' : '';
    html += `<option value="${val}"${sel}>${lbl}</option>`;
  });
  html += `</select>`;
  return `<div style="margin-bottom:6px;">
    <div style="font-size:10px;color:var(--text2);margin-bottom:2px;">${label}</div>
    ${html}
  </div>`;
}

// ── 재주 선택 모달: 인라인 choice UI (배경 지식 입력과 완전히 동일한 방식) ──
// 지식(lore) 자유입력·기술(skill)·커스텀(custom)·기본기술(skill_defaults)을 선택 모달 상세 패널에서
// 바로 입력한다. 값은 _modalChoices.featChoice에 임시 저장 → confirmModal이 추가되는 재주에 반영.
// (기존 재주 탭 인라인 _buildFeatChoiceUI는 '나중 편집' surface로 그대로 유지 — 동일 데이터(feat.choice) 공유.)
function _existingFeatChoiceForModal(item) {
  if (typeof featSlug !== 'function') return '';
  // ★ 편집 중인 '바로 그 슬롯'의 현재 재주와 이 항목이 동일할 때만 기존 choice 프리필(재선택/편집).
  //   새 추가(빈 슬롯이거나 다른 재주)엔 프리필 금지 — 반복 재주(추가 지식)를 새로 넣을 때 다른 인스턴스의
  //   지식명이 복제돼 모두 같은 슬롯(동명)으로 몰리던 버그 방지.
  if (growthPendingKey == null || growthPendingLevel == null) return '';
  const cur = state.growth && state.growth[growthPendingLevel] && state.growth[growthPendingLevel][growthPendingKey];
  if (!cur) return '';
  const itemSlug = item.id || featSlug(item.name_ko || item.name || '');
  if (!itemSlug || featSlug(cur) !== itemSlug) return '';
  const arr = state.feats[growthPendingFeatType];
  if (!Array.isArray(arr)) return '';
  const f = arr.find(x => x && featSlug(x) === itemSlug && x.level === growthPendingLevel);
  return (f && f.choice) || '';
}

function _buildFeatModalChoiceUI(item) {
  _modalChoices = {}; // 다른 타입 잔류값 초기화 (선택 안 한 재주면 빈 값)
  if (typeof _getFeatEffectsDef !== 'function' || !item) return '';
  const def = _getFeatEffectsDef(item.id || item.name_en || item.en || item.name_ko || item.name || '');
  if (!def || !def.choice) return '';
  const ch = def.choice;
  // 영역 입문자/고급 영역: 옵션 = 현재 신격의 영역(동적). id로 판별(effects의 curated choice id).
  const isDomainChoice = ch.id === 'cho-domain-initiate' || ch.id === 'cho-advanced-domain';
  // 인라인으로 다룰 타입만 (spell_cantrip 등 팝업형은 확정 후 기존 팝업 유지)
  const inline = (ch.type === 'lore' || ch.type === 'skill' || ch.type === 'skill_fixed'
    || ch.type === 'skill_defaults' || isDomainChoice || (ch.type === 'custom' && ch.options)
    || (ch.type === 'feat_pick' && ch.inline));
  if (!inline) return '';

  const skills = (typeof SKILLS !== 'undefined') ? SKILLS.filter(s => !s.isLore) : [];
  const existing = _existingFeatChoiceForModal(item);
  _modalChoices = { type: 'feat', featChoiceType: ch.type, featChoice: existing || '' };
  // 하나를 고르는 선택(기술·영역·지식·목록)은 창 안에서 묻지 않는다 — 재주를 고르면 빌더의 재주 칸 바로 아래에 선택 칸이 생긴다.
  //   (같은 재주를 다시 고를 때는 이미 고른 값을 그대로 이어 준다)
  if (ch.type === 'lore' || ch.type === 'skill' || isDomainChoice || (ch.type === 'custom' && ch.options)) {
    const _slug = item.id || (typeof featSlug === 'function' ? featSlug(item.name_ko || item.name || '') : '');
    let _core = _slug === 'additional-lore';
    try { const d = (typeof PF2eData !== 'undefined') ? PF2eData.ref('feats', _slug) : null; if (d && (d.system.rules || []).some(r => r.key === 'ChoiceSet')) _core = true; } catch (e) {}
    if (!_core && ch.type === 'custom' && !isDomainChoice && !(ch.options || []).length) return '';   // 고를 것이 없는 목록
    return `<div class="feat-choice-note">📋 ${ch.label || '선택'} — 재주를 고르면 재주 칸 바로 아래에서 고릅니다.</div>`;
  }

  let inner = '', note = '비워 두면 나중에 재주 탭에서 입력할 수 있습니다.';
  if (isDomainChoice) {
    // 현재 신격(성장계획 신격 슬롯)의 영역만 선택 가능. 선택 영역 → 초기/고급 집중주문 부여($domain_initial/advanced).
    const deity = (state.deity && typeof _getDeity === 'function') ? _getDeity(state.deity) : null;
    const isAdv = ch.id === 'cho-advanced-domain';
    const DB = (typeof DOMAIN_DB !== 'undefined') ? DOMAIN_DB : null;
    if (!deity || !(Array.isArray(deity.domains) && deity.domains.length)) {
      inner = `<div style="font-size:11px;color:var(--text2);padding:6px 8px;background:var(--bg4);border-radius:4px;">먼저 <b>신격</b>을 선택하세요 (성장계획 상단 🙏 신격 슬롯).</div>`;
      note = '';
    } else {
      let domSlugs = deity.domains.slice();
      if (isAdv) {
        const initiated = new Set();
        Object.values(state.feats).flat().forEach(f => { if (f && featSlug(f) === 'domain-initiate' && f.choice) initiated.add(f.choice); });
        domSlugs = domSlugs.filter(s => initiated.has(s));
      }
      if (isAdv && !domSlugs.length) {
        inner = `<div style="font-size:11px;color:var(--text2);padding:6px 8px;background:var(--bg4);border-radius:4px;">먼저 <b>영역 입문자</b>로 영역을 선택하세요.</div>`;
        note = '';
      } else {
        const opts = domSlugs.map(slug => {
          const d = DB ? DB[slug] : null;
          const spSlug = d ? (isAdv ? d.advanced : d.initial) : null;
          const sp = (spSlug && typeof getSpell === 'function') ? getSpell(spSlug) : null;
          const nm = (d && d.name) || slug;
          const spName = sp ? (sp.name_ko || sp.name_en) : (spSlug || '');
          return { value: slug, name: nm + (spName ? ` — ${spName}` : '') };
        });
        inner = `<select id="feat-choice-sel" onchange="_modalChoices.featChoice=this.value" style="${_selStyle}">
          <option value="">— 영역 선택 —</option>
          ${opts.map(o => `<option value="${o.value}"${o.value === existing ? ' selected' : ''}>${o.name}</option>`).join('')}
        </select>`;
        note = `${deity.name_ko}의 영역에서 선택 → 해당 영역의 ${isAdv ? '고급' : '초기'} 집중주문을 얻습니다.`;
      }
    }
  } else if (ch.type === 'lore') {
    const cur = (existing || '').replace(/"/g, '&quot;');
    inner = `<input type="text" id="feat-choice-lore" value="${cur}" placeholder="지식 분야 입력 (예: 소문 지식)" maxlength="30"
      oninput="_modalChoices.featChoice=this.value" style="${_selStyle}">`;
  } else if (ch.type === 'skill_fixed') {
    const fid = ch.fixedSkill || '';
    _modalChoices.featChoice = fid;
    const fname = (skills.find(s => s.id === fid) || {}).name || fid;
    inner = `<div style="font-size:12px;">${fname}</div>`;
    note = '';
  } else if (ch.type === 'skill' || (ch.type === 'custom' && ch.options)) {
    const minRank = (ch.type === 'skill' && ch.filter && ch.filter.min_rank) || 0;
    const opts = (ch.type === 'custom')
      ? ch.options.map(o => ({ value: o.id, name: o.name }))
      : skills.filter(s => {
          if (!minRank) return true;
          const rank = parseInt((document.getElementById('sk-prof-' + s.id) || {}).value || 0);
          return rank >= minRank || s.id === existing;
        }).map(s => ({ value: s.id, name: s.name }));
    inner = `<select id="feat-choice-sel" onchange="_modalChoices.featChoice=this.value" style="${_selStyle}">
      <option value="">— 선택 —</option>
      ${opts.map(o => `<option value="${o.value}"${o.value === existing ? ' selected' : ''}>${o.name}</option>`).join('')}
    </select>`;
  } else if (ch.type === 'skill_defaults') {
    const defaults = ch.defaults || [];
    const count = ch.count || defaults.length;
    const vals = (existing || defaults.join(',')).split(',');
    _modalChoices.featChoice = vals.slice(0, count).join(',');
    for (let i = 0; i < count; i++) {
      const sv = vals[i] || defaults[i] || '';
      inner += `<div style="margin-bottom:4px;"><select data-fcd="${i}" onchange="_onFeatModalDefaultsChange(${count})" style="${_selStyle}">
        ${skills.map(s => `<option value="${s.id}"${s.id === sv ? ' selected' : ''}>${s.name}</option>`).join('')}
      </select></div>`;
    }
  } else if (ch.type === 'feat_pick' && ch.inline) {
    // 결단 탐험가/다중 뮤즈: 2단계(주 결단 제외 결단/뮤즈 → 그 선결 1레벨 재주) + 효과 정보 박스. 확정 시 $choice grant_feat가 부여.
    inner = (typeof _explorerHtml === 'function') ? _explorerHtml(ch, 'feat-choice', existing, 'modal') : '';
    note = '주 결단/뮤즈를 제외한 결단/뮤즈를 고르고, 그 결단을 선결로 하는 1레벨 재주를 선택하세요.';
  }

  return `<div style="border:1px solid var(--border);border-radius:6px;padding:10px;margin-top:10px;">
    <div style="font-size:11px;font-weight:600;color:var(--accent);margin-bottom:6px;">📋 ${ch.label || '선택'}</div>
    ${inner}
    ${note ? `<div style="font-size:10px;color:var(--text2);margin-top:4px;">${note}</div>` : ''}
  </div>`;
}

function _onFeatModalDefaultsChange(count) {
  const vals = [];
  document.querySelectorAll('[data-fcd]').forEach(s => vals.push(s.value));
  if (_modalChoices) _modalChoices.featChoice = vals.slice(0, count).join(',');
}

// confirmModal에서 방금 추가된 재주에 모달 상세의 인라인 choice 값을 반영
function _applyModalFeatChoice(feat) {
  if (!feat || !_modalChoices || _modalChoices.type !== 'feat') return;
  if (typeof _modalChoices.featChoice === 'string' && _modalChoices.featChoice.trim()) {
    feat.choice = _modalChoices.featChoice.trim();
  }
}

// ── 클래스 발전 표 (Table) ──
function _buildClassProgressionTable(cls) {
  if (!cls || typeof CLASS_FEATURE_NAMES === 'undefined') return '';
  const cfn = CLASS_FEATURE_NAMES[cls.id] || [];
  const gt = getGrowthTable(cls);
  const curLv = getLevel();

  let rows = '';
  for (let lv = 1; lv <= 20; lv++) {
    const plan = gt[lv] || {};
    const parts = [];

    // 클래스 특성
    const feats = cfn.filter(f => f.lv === lv);
    feats.forEach(f => parts.push(f.name_ko));

    // GROWTH_TABLE 항목
    if (plan.classFeat) parts.push('클래스 재주');
    if (plan.ancestryFeat) parts.push('혈통 재주');
    if (plan.generalFeat) parts.push('일반 재주');
    if (plan.skillFeat) parts.push('기술 재주');
    if (plan.skillIncrease) parts.push('기술 증가');
    if (plan.boosts) parts.push('능력치 증강');
    if (lv === 1) { parts.push('혈통과 배경'); parts.push('초기 숙련도'); }

    const isFuture = lv > curLv;
    const rowBg = lv === curLv ? 'rgba(245,197,24,0.12)' : (lv % 2 === 0 ? 'var(--bg3)' : 'transparent');
    const dimStyle = isFuture ? 'opacity:0.4;' : '';
    const lvColor = lv === curLv ? '#f5c518' : (isFuture ? 'var(--text2)' : 'var(--accent)');
    rows += `<tr style="background:${rowBg};${dimStyle}">
      <td style="padding:3px 6px;text-align:center;font-weight:600;color:${lvColor};border-right:1px solid var(--border);white-space:nowrap;">${lv}</td>
      <td style="padding:3px 6px;font-size:11px;line-height:1.5;">${parts.join(', ')}</td>
    </tr>`;
  }

  return `<div id="class-progression-table" style="margin:10px 0;border:1px solid var(--border);border-radius:6px;overflow:hidden;">
    <div style="font-size:11px;font-weight:600;color:var(--accent);padding:8px 10px;background:var(--bg3);border-bottom:1px solid var(--border);">📋 ${cls.name} 발전 표</div>
    <div>
    <table style="width:100%;border-collapse:collapse;font-size:11px;color:var(--text1);">
      <thead><tr style="background:var(--bg4);border-bottom:1px solid var(--border);">
        <th style="padding:4px 6px;text-align:center;font-size:10px;color:var(--text2);border-right:1px solid var(--border);">레벨</th>
        <th style="padding:4px 6px;text-align:left;font-size:10px;color:var(--text2);">클래스 특성</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    </div>
  </div>`;
}

// ── 클래스 모달: 레벨별 통합 UI ──
function _buildClassChoicesUI(cls) {
  // ── 정규화된 데이터 사용 (CLASSES.fixed_skills/choice_skill_groups/free_skill_count) ──
  const skillNameById = {};
  if (typeof SKILLS !== 'undefined') SKILLS.forEach(s => { skillNameById[s.id] = s.name; });
  const fixedSkills = (cls.fixed_skills || []).map(id => skillNameById[id] || id);
  const choiceSkills = (cls.choice_skill_groups || []).map(grp => grp.map(id => skillNameById[id] || id));
  const trainableBase = cls.free_skill_count || 0;
  const deitySkill = !!cls.deity_skill;
  const _inlineDeity = _classHasInlineDeity(cls);   // 신격 인라인 클래스(클레릭 deity_skill / 챔피언 deity-champion)

  _modalChoices = { type: 'class', fixedSkills, choiceSkills, trainableBase, deitySkill, trainableSkills: Array(trainableBase).fill(''), chosenFixedSkills: Array(choiceSkills.length).fill(''), bloodlineExemplar: '', classFeatureChoices: {} };

  // ── 이전 선택값 복원 (같은 클래스가 이미 선택된 경우) ──
  if (state.selectedClass?.id === cls.id) {
    const saved = state.initialChoices?.class;
    // 소서러 혈통 표본/원소/지니 유형 선택 복원
    _modalChoices.bloodlineExemplar = state.bloodlineExemplar || (saved && saved.bloodlineExemplar) || '';
    // 클래스 특성 선택(자연의 목소리 등) 복원 — state 우선, initialChoices 폴백
    _modalChoices.classFeatureChoices = Object.assign({}, (saved && saved.classFeatureChoices) || {}, state.classFeatureChoices || {});
    // trainableSkills: growth에 저장된 값 우선, 없으면 initialChoices
    const savedTraining = state.growth?.[1]?.skillTraining || (saved ? saved.trainableSkills : []) || [];
    for (let i = 0; i < trainableBase && i < savedTraining.length; i++) {
      _modalChoices.trainableSkills[i] = savedTraining[i] || '';
    }
    // chosenFixedSkills 복원
    const savedFixed = saved?.chosenFixedSkills || [];
    for (let i = 0; i < choiceSkills.length && i < savedFixed.length; i++) {
      _modalChoices.chosenFixedSkills[i] = savedFixed[i] || '';
    }
  }

  // ── 클래스 특성 수집 ──
  const maxLv = getLevel();
  const classFeats = typeof CLASS_FEATURE_NAMES !== 'undefined' ? (CLASS_FEATURE_NAMES[cls.id] || []).filter(f => f.lv <= maxLv) : [];
  // ⚠ 현재 선택된 서브클래스가 '이 클래스' 소속일 때만 사용(타 클래스 잔류 방지 — 클레릭 교의가 챔피언에 새던 버그)
  const _selSub = state.selectedSubclass;
  const subId = (_selSub && _selSub.class_id === cls.id) ? _selSub.id : null;
  const subFeats = subId
    ? (SUBCLASS_DB.find(s => s.id === subId)?.features || []).filter(f => f.lv <= maxLv) : [];
  const allFeats = [...classFeats, ...subFeats].sort((a, b) => a.lv - b.lv || a.name_ko.localeCompare(b.name_ko));
  const featsByLv = {};
  allFeats.forEach(f => { (featsByLv[f.lv] = featsByLv[f.lv] || []).push(f); });
  // ── 서브클래스 HTML 미리 준비 ── (신격/교의/신성원천 UI = deity_skill 플래그, 하드코딩 'cleric' 대신)
  let subclassHtml = '';
  if (deitySkill) {
    subclassHtml = _buildClericChoicesUI();
  } else if (typeof SUBCLASS_DB !== 'undefined') {
    const allSubs = SUBCLASS_DB.filter(s => s.class_id === cls.id);
    // 다차원 서브클래스(챔피언 원인+헌신자의 축복, 사이킥 의식+잠재의식 등): 레벨1 '주 차원'만 서브클래스 카드로.
    //   주 차원 = 성장표 kind:subclass 특성 중 최저 레벨의 name_ko. 그 외 차원(헌신자의 축복 lv3 등)은 후속 배치.
    const _subRoster = (typeof CLASS_FEATURE_NAMES !== 'undefined' ? (CLASS_FEATURE_NAMES[cls.id] || []) : []).filter(f => f.kind === 'subclass').slice().sort((a, b) => (a.lv || 1) - (b.lv || 1));
    // ⚠ 단일 차원 클래스는 성장표 특성명(예: '드루이드 교단'·'헌터스 엣지'·'로그의 수법'·'아케인 논문')이
    //   subclass_type('교단'·'사냥 방식'·'전문'·'비전 학파')과 달라도 반드시 그 유일 유형을 씀 — name_ko 직접 매칭이면
    //   드루이드·레인저·로그·위저드 드롭다운이 통째로 사라짐(불일치 4종). 다차원만 특성명으로 주 차원 선별.
    const _subTypes = [...new Set(allSubs.map(s => s.subclass_type).filter(Boolean))];
    let primaryType;
    if (_subTypes.length <= 1) {
      primaryType = _subTypes[0] || (allSubs[0] && allSubs[0].subclass_type);
    } else {
      const _primName = _subRoster.length ? _subRoster[0].name_ko : '';
      primaryType = _subTypes.find(t => t === _primName || (_primName && (_primName.includes(t) || t.includes(_primName)))) || _subTypes[0];
    }
    const subs = primaryType ? allSubs.filter(s => s.subclass_type === primaryType) : allSubs;
    if (subs.length > 0) {
      const subLabel = subs[0].subclass_type || '서브클래스';
      subclassHtml = _buildSubclassChoiceUI(cls.id, subLabel, subs, (typeof _bloodlineGuideHtml === 'function') ? _bloodlineGuideHtml(cls.id) : '');
    } else {
      // 서브클래스가 없는 클래스(파이터·몽크): 선택 드롭다운 대신 「클래스 핵심 특징」 안내 박스만 표시(다른 클래스와 동일한 설명 패널 제공).
      const _cg = (typeof _bloodlineGuideHtml === 'function') ? _bloodlineGuideHtml(cls.id) : '';
      if (_cg) subclassHtml = _classFeatureBlock('⚙', '클래스 핵심 특징', '', () => _cg, false, false);
    }
    // 신격 선택 클래스(deity-* 특성 보유, 예: 챔피언) — 신격·성별화·헌신 주문 카드를 인라인 추가(클레릭과 평행).
    const _roster = (typeof CLASS_FEATURE_NAMES !== 'undefined' ? (CLASS_FEATURE_NAMES[cls.id] || []) : []);
    const _deityFeat = _roster.find(f => /^deity-/.test(String(f.slug || f.id || '')));
    if (_deityFeat) {
      const _savedSanct = state.sanctification || '';
      const _savedDevotion = state.devotionSpell || '';
      subclassHtml += _classFeatureBlock('🙏', _deityFeat.name_ko, _deityFeat.name_en, () => _choiceCardBody(_deityFeat.slug || _deityFeat.id, _championDeityControlHtml(_savedSanct)), false, false);
      const _devFeat = _roster.find(f => (f.slug || f.id) === 'devotion-spells');
      if (_devFeat) subclassHtml += _classFeatureBlock('✨', _devFeat.name_ko, _devFeat.name_en, () => _choiceCardBody('devotion-spells', _championDevotionControlHtml(_savedDevotion)), false, false);
      // 헌신자의 축복(3레벨 택1)은 원인과 별개 선택 특성 → 1레벨 서브클래스 영역이 아니라 해당 레벨(3레벨) 섹션에 배치(아래 레벨 루프).
    }
  }

  // ── 레벨별 통합 렌더링 ──
  let html = '';

  // 1레벨에 들어갈 항목 수집
  const lv1Feats = featsByLv[1] || [];
  const hasLv1Content = true; // 기술 숙련은 항상 있음

  // === 1레벨 ===
  html += _classLevelHeader(1);

  // 기술 숙련 선택 = 성장 빌더 「기술 훈련」 기어로 일원화(v0.283) → 클래스 모달에서 제거(전 클래스).
  //   클래스 모달은 '클래스 고르기 + 특성 설명'만. 실제 선택(기술·서브클래스·신격 등)은 전부 빌더에서.

  // 서브클래스/신격/성별화/신성원천 선택 UI = 성장 빌더 정체성 필드로 일원화(v0.283) → 모달에서 제거(subclassHtml 미렌더).
  //   서브클래스가 부여하는 특성은 아래 레벨 루프가 설명 박스로 그림(선택 컨트롤 없이).
  // 부여 트리 — subclassHtml이 _modalChoices.subclass를 설정한 뒤에 계산(선택한 교리 기준).
  const _gm = _modalGrantMap(cls);

  // 1레벨 클래스 특성 블록들 (서브클래스 특성 + 선택 UI 담당분은 제외 — 중복 렌더 방지)
  lv1Feats.filter(f => !subFeats.includes(f) && !_featInChoiceUI(f, _inlineDeity)).forEach(f => {
    html += `<div class="cfp-dynamic">${_classFeatureBlock('⚡', f.name_ko, f.name_en, () => {
      return (f.desc ? `<div class="cfb-desc">${resolveDescRefs(f.desc)}</div>` : '') + _classBlockGrantsHtml(f, _gm) + _classFeatureChoiceHtml(f);
    }, false, true)}</div>`;
  });

  // === 2레벨 이상 ===
  const otherLevels = Object.keys(featsByLv).map(Number).filter(lv => lv > 1).sort((a, b) => a - b);
  otherLevels.forEach(lv => {
    const lvFeats = featsByLv[lv].filter(f => !_featInChoiceUI(f, _inlineDeity));
    // 챔피언 헌신자의 축복(3레벨 택1) = 인라인 선택 카드로 해당 레벨에 배치(신격/헌신 카드와 동일 패턴, 원인과 별개).
    const _blessF = _inlineDeity && (featsByLv[lv] || []).find(f => (f.slug || f.id) === 'blessing-of-the-devoted');
    if (!lvFeats.length && !_blessF) return;
    html += `<div class="cfp-dynamic">${_classLevelHeader(lv)}`;
    lvFeats.forEach((f, fi) => {
      const isSub = subFeats.includes(f);
      html += _classFeatureBlock('⚡', f.name_ko, f.name_en, () => {
        return (f.desc ? `<div class="cfb-desc">${resolveDescRefs(f.desc)}</div>` : '') + _classBlockGrantsHtml(f, _gm) + _classFeatureChoiceHtml(f);
      }, isSub, true);
    });
    if (_blessF) html += _classFeatureBlock('🎁', _blessF.name_ko, _blessF.name_en, () => _choiceCardBody('blessing-of-the-devoted', _championBlessingControlHtml(state.championBlessing || '')), false, false);
    html += `</div>`;
  });

  // 1~20레벨 클래스 특성 표시는 클래스 모달에서 제거(v0.296) — 클래스를 고르면 성장 빌더가 레벨별
  //   특성 박스로 충실히 표시하므로 모달은 'flavor + 스탯블록'만. 위 계산(_modalChoices/분류/부여맵)은
  //   부수효과(커밋용 _modalChoices) 보존 위해 유지하고, 레벨 특성 html만 미반환.
  void html;
  return '';
}

// ── 레벨 헤더 ──
function _classLevelHeader(lv) {
  const curLv = getLevel();
  const isCurrent = lv === curLv;
  const isFuture = lv > curLv;
  const lvColor = isCurrent ? '#f5c518' : (isFuture ? 'var(--text2)' : 'var(--accent)');
  const dimStyle = isFuture ? 'opacity:0.45;' : '';
  return `<div id="class-lv-${lv}" style="display:flex;align-items:center;gap:8px;margin:${lv === 1 ? '6' : '16'}px 0 8px;${dimStyle}">
    <div style="font-size:13px;font-weight:700;color:${lvColor};white-space:nowrap;">${lv}레벨</div>
    <div style="flex:1;height:1px;background:var(--border);"></div>
  </div>`;
}

// ── 클래스 특성 블록 카드 (표준 아코디언 박스 + 아이콘) ──
// collapsible=true: 재주/특성 카탈로그(PF2eFeat)에서 아이콘·설명을 해소해 클릭-펼침 아코디언으로.
//   contentFn이 빈 본문을 반환하면 카탈로그 desc로 자동 보강(FVTT 클래스 특성은 name만 옴).
// collapsible=false(기본): 인터랙티브 콘텐츠(기술 숙련 드롭다운 등) — 항상 펼침.
// 모달 부여 항목 한 장 = 모달 특성 카드(.cfb-card) 아코디언 — 클릭 시 설명 표시(다른 모달 카드와 동일 형식).
//   자신이 다시 부여하는 것(영역 입문→집중주문)은 body에 카드로 재귀 중첩.
function _modalGrantCardHtml(child, gm, depth) {
  const isSpell = child.kind === 'spell';
  const scope = isSpell ? 'spell' : 'feat';
  const dataObj = isSpell ? (typeof getSpell === 'function' && getSpell(child.slug))
                          : (typeof getFeat === 'function' && getFeat(child.slug));
  const nameKo = (child.name || '').split(' (')[0].trim() || (dataObj && (dataObj.name_ko || dataObj.name_en)) || child.slug;
  const nameEn = (dataObj && dataObj.name_en) || '';
  const badge = isSpell ? '부여 주문' : '부여 재주';
  const rawDesc = dataObj ? (dataObj.desc || dataObj.summary || '') : '';
  const descHtml = rawDesc ? `<div class="cfb-desc">${typeof resolveDescRefs === 'function' ? resolveDescRefs(rawDesc) : rawDesc}</div>` : '';
  const kids = depth < 4 ? (gm.childrenOf[child.slug] || []) : [];
  const kidsHtml = kids.map(c => _modalGrantCardHtml(c, gm, depth + 1)).join('');
  return _subFeatCard(scope, dataObj, nameKo, nameEn, badge, descHtml + kidsHtml);
}

// 모달 특성 블록용: 특성 slug이 부여하는 재주/주문을 모달 카드(.cfb-card)로 중첩(gm=출처 트리).
function _classBlockGrantsHtml(f, gm) {
  if (!gm || typeof _subFeatCard !== 'function') return '';
  const slug = featSlug(f.slug || f.id || f.name_en || f.name_ko);
  const kids = gm.childrenOf[slug] || [];
  if (!kids.length) return '';
  return `<div style="margin-top:6px;">${kids.map(c => _modalGrantCardHtml(c, gm, 1)).join('')}</div>`;
}

// 모달(선택 미리보기) 부여 트리 — 빌더의 _growthGrantMap은 '커밋 상태'를 읽지만, 모달은 확정 전이라
//   방금 고른(tentative) 서브클래스의 부여를 즉시 보여줘야 함 → 성장표 부여 칸에서 직접 계산.
//   출처 = PF2eClass.subclassGrantTable(subId)(= DataManager '서브클래스성장' 탭 부여 칸). 하위 부여는 재주 효과행 재귀.
//   귀속 = PF2e 규칙상 부여 주체인 레벨별 발전 특성(첫 번째 교리 등). 발전 특성 없으면 서브클래스 선택 특성.
function _modalGrantMap(cls) {
  const out = { childrenOf: {} };
  if (!cls || typeof CLASS_FEATURE_NAMES === 'undefined' || typeof getEffectRows !== 'function') return out;
  const curLevel = getLevel();
  const roster = CLASS_FEATURE_NAMES[cls.id] || [];
  const advByLevel = {};
  roster.forEach(f => { if (f.lv <= curLevel && /-doctrine$/.test(String(f.slug || f.id || ''))) advByLevel[f.lv] = featSlug(f.slug || f.id); });
  const subKindFeat = roster.find(f => f.kind === 'subclass' && f.lv <= curLevel);
  const subParent = subKindFeat ? featSlug(subKindFeat.slug || subKindFeat.id) : null;
  const advFor = lv => advByLevel[lv] || subParent;
  const push = (k, v) => { if (!k) return; (out.childrenOf[k] = out.childrenOf[k] || []).push(v); };
  const subId = (typeof _modalChoices !== 'undefined' && _modalChoices && _modalChoices.subclass)
    || (state.selectedSubclass && state.selectedSubclass.class_id === cls.id ? state.selectedSubclass.id : null);
  if (!subId) return out;
  const SPTYPE = /grant_(focus|known|innate)_spell/;
  const seen = new Set();
  const addGrantRows = (ownerSlug, parentResolver) => {
    if (seen.has(ownerSlug)) return; seen.add(ownerSlug);   // 순환 방지
    getEffectRows(ownerSlug).forEach(r => {
      const tgt = String(r.target || '');
      if (!tgt || tgt.startsWith('$')) return;   // 미해소 플레이스홀더($domain_initial 등)는 미리보기에서 스킵
      if (r.type === 'grant_feat') {
        const fo = (typeof getFeat === 'function') ? getFeat(tgt) : null;
        const slug = fo ? fo.id : tgt;
        const name = fo ? (fo.name_ko + (fo.name_en ? ` (${fo.name_en})` : '')) : tgt;
        push(parentResolver(r.lv || 1), { kind: 'feat', slug, name, lv: r.lv || 1 });
        addGrantRows(slug, () => slug);   // 이 재주가 다시 부여하는 것(해소되는 것만) 재귀 중첩
      } else if (SPTYPE.test(r.type)) {
        const sp = (typeof getSpell === 'function') ? getSpell(tgt) : null;
        push(parentResolver(r.lv || 1), { kind: 'spell', slug: sp ? sp.id : tgt, name: sp ? (sp.name_ko || sp.name_en) : tgt, lv: r.lv || 1 });
      }
    });
  };
  // 1차(서브클래스가 직접 부여) = 성장표(subclass_progression) 직접 소스. 하위(부여된 재주가 또 부여하는 것)는 재주 효과행(addGrantRows 재귀).
  const gt = (typeof PF2eClass !== 'undefined' && PF2eClass.subclassGrantTable) ? PF2eClass.subclassGrantTable(subId, curLevel) : null;
  if (gt) {
    gt.feats.forEach(fe => {
      const fo = (typeof getFeat === 'function') ? getFeat(fe.slug) : null;
      const slug = fo ? fo.id : fe.slug;
      const name = fo ? (fo.name_ko + (fo.name_en ? ` (${fo.name_en})` : '')) : fe.slug;
      push(advFor(fe.lv || 1), { kind: 'feat', slug, name, lv: fe.lv || 1 });
      addGrantRows(slug, () => slug);   // 이 재주가 다시 부여하는 것(재주 효과행) 재귀 중첩
    });
    gt.spells.forEach(sr => {
      const sp = (typeof getSpell === 'function') ? getSpell(sr.slug) : null;
      push(advFor(sr.lv || 1), { kind: 'spell', slug: sp ? sp.id : sr.slug, name: sp ? (sp.name_ko || sp.name_en) : sr.slug, lv: sr.lv || 1 });
    });
  }
  return out;
}

function _classFeatureBlock(icon, nameKo, nameEn, contentFn, isSub, collapsible) {
  const subTag = isSub ? `<span class="cfb-subtag">서브클래스</span>` : '';
  // 아이콘/설명 해소: FVTT 재주 카탈로그 우선 → 레거시 getFeat
  let fo = null;
  if (typeof PF2eFeat !== 'undefined' && PF2eFeat.ready && PF2eFeat.ready()) fo = PF2eFeat.getFeatLegacy(nameEn) || PF2eFeat.getFeatLegacy(nameKo);
  if (!fo && typeof getFeat === 'function') fo = getFeat(nameEn) || getFeat(nameKo);
  const iconHtml = (fo && typeof iconImg === 'function' && iconImg('feat', fo, 'cfb-ic')) || `<span class="cfb-emoji">${icon}</span>`;

  let body = contentFn ? contentFn() : '';
  const _stripEmpty = h => !h || !String(h).replace(/<[^>]*>/g, '').trim();
  if (collapsible && _stripEmpty(body) && fo) {
    const d = fo.desc || fo.summary || '';
    body = d ? `<div class="cfb-desc">${typeof resolveDescRefs === 'function' ? resolveDescRefs(d) : d}</div>` : '';
  }
  const hasBody = !_stripEmpty(body);

  if (collapsible) {
    return `<div class="cfb-card">
      <div class="cfb-head${hasBody ? ' cfb-clickable' : ''}"${hasBody ? ' onclick="_toggleClassFeatInline(this)"' : ''}>
        <span class="cfb-icon">${iconHtml}</span>
        <span class="cfb-name">${nameKo} <span class="cfb-en">${nameEn}</span></span>${subTag}
        ${hasBody ? '<span class="cfb-chev">▾</span>' : ''}
      </div>
      ${hasBody ? `<div class="cfb-body">${body}</div>` : ''}
    </div>`;
  }
  // 비접이식: 인터랙티브 콘텐츠 — 항상 펼침
  return `<div class="cfb-card">
    <div class="cfb-head cfb-static"><span class="cfb-icon">${iconHtml}</span><span class="cfb-name">${nameKo} <span class="cfb-en">${nameEn}</span></span>${subTag}</div>
    <div class="cfb-body cfb-open">${body}</div>
  </div>`;
}

// 아코디언 토글 (한 카드씩 독립 — 주문/장비 인라인과 동일 언어)
function _toggleClassFeatInline(headEl) {
  const card = headEl.closest('.cfb-card'); if (!card) return;
  const body = card.querySelector('.cfb-body'); if (!body) return;
  const willOpen = !body.classList.contains('cfb-open');
  body.classList.toggle('cfb-open', willOpen);
  headEl.classList.toggle('cfb-head-open', willOpen);
}

// 서브클래스 부여 항목(재주/주문/특성) 공용 아코디언 카드
function _subFeatCard(scope, item, nameKo, nameEn, badge, descHtml) {
  const ic = (item && typeof iconImg === 'function' && iconImg(scope, item, 'cfb-ic')) || `<span class="cfb-emoji">${scope === 'spell' ? '✨' : '🎖'}</span>`;
  const hasBody = descHtml && String(descHtml).replace(/<[^>]*>/g, '').trim();
  return `<div class="cfb-card">
    <div class="cfb-head${hasBody ? ' cfb-clickable' : ''}"${hasBody ? ' onclick="_toggleClassFeatInline(this)"' : ''}>
      <span class="cfb-icon">${ic}</span>
      <span class="cfb-name">${nameKo} <span class="cfb-en">${nameEn || ''}</span></span>
      ${badge ? `<span class="cfb-subtag">${badge}</span>` : ''}
      ${hasBody ? '<span class="cfb-chev">▾</span>' : ''}
    </div>
    ${hasBody ? `<div class="cfb-body">${descHtml}</div>` : ''}
  </div>`;
}

// 선택 UI(서브클래스 드롭다운·클레릭 신격/신성원천 UI)가 이미 담당하는 특성은 클래스특성 박스로 중복 렌더하지 않음.
//   kind=subclass → 서브클래스 드롭다운이 담당(교리·뮤즈·혈통 등, 전 클래스).
//   kind=choice   → deitySkill(클레릭) 신격/신성원천 UI가 담당(deity-cleric·divine-font)일 때만.
//   그 외 choice(voice-of-nature·monk 경로·kineticist gates 등)는 전용 UI가 없으므로 박스로 표시 유지.
// 선택 UI(서브클래스/신격/신성원천/헌신주문 카드)가 담당하는 특성인가 → 일반 특성 블록에서 제외(중복 렌더 방지).
//   inlineDeity = 신격 인라인 클래스(클레릭 deity_skill, 챔피언 deity-champion). deity-*/divine-font/devotion-spells 카드가 담당.
// 클래스 특성(kind:choice, 예: 드루이드 자연의 목소리=동물/식물 공감)의 인라인 선택 드롭다운.
//   curated 효과의 choice.options(option_id/option_name)를 그대로 노출. 선택은 _modalChoices에 tentative 저장 →
//   확정 시 state.classFeatureChoices에 반영 → applyClassFeatures가 auto 부여 특성의 choice로 주입(→choiceEffects 적용).
//   신격/신성원천(deitySkill) choice는 별도 UI가 담당하므로 여기서 제외.
function _classFeatureChoiceHtml(f) {
  if (!f || f.kind !== 'choice') return '';
  const slug = f.slug || f.id; if (!slug) return '';
  if (_modalChoices && _modalChoices.deitySkill && /^(deity-|divine-font)/.test(slug)) return '';
  const def = (typeof EFFECTS_DB !== 'undefined') ? EFFECTS_DB[slug] : null;
  const ch = def && def.choice;
  if (!ch || !Array.isArray(ch.options) || !ch.options.length) return '';
  const cur = (_modalChoices && _modalChoices.classFeatureChoices && _modalChoices.classFeatureChoices[slug]) || '';
  const opts = ch.options.map(o => `<option value="${o.option_id}"${o.option_id === cur ? ' selected' : ''}>${o.option_name || o.name || o.option_id}</option>`).join('');
  return `<div style="margin-top:8px;padding:6px 8px;background:var(--bg4);border-radius:4px;border-left:2px solid var(--gold);">
    <div style="font-size:11px;font-weight:600;color:var(--text2);margin-bottom:4px;">${ch.label || '선택'}</div>
    <select onchange="_onClassFeatureChoice('${slug}', this.value)" style="${_selStyle}">
      <option value="">— 선택 —</option>${opts}
    </select>
  </div>`;
}
function _onClassFeatureChoice(slug, val) {
  if (!_modalChoices.classFeatureChoices) _modalChoices.classFeatureChoices = {};
  _modalChoices.classFeatureChoices[slug] = val || '';
  if (typeof _validateInitialChoices === 'function') _validateInitialChoices();
}

function _featInChoiceUI(f, inlineDeity) {
  if (!f || !f.kind) return false;
  if (f.kind === 'subclass') return true;
  if (f.kind === 'choice' && inlineDeity) return true;   // deity-*, divine-font 등
  if (inlineDeity && String(f.slug || f.id || '') === 'devotion-spells') return true;   // 챔피언 헌신 주문 카드가 담당
  return false;
}

// ── 서브클래스 변경 시 레벨별 UI 전체 갱신 ──
function _refreshClassFeaturesPreview() {
  const container = document.getElementById('class-level-ui');
  if (!container || !_modalChoices || _modalChoices.type !== 'class') return;
  const cls = typeof modalSelected !== 'undefined' ? modalSelected : null;
  if (!cls) return;
  // 전체 UI를 다시 빌드하면 _modalChoices가 초기화되므로
  // 서브클래스 변경 시에는 클래스 특성 부분만 갱신
  // → 레벨 2+ 섹션을 다시 렌더링
  const maxLv = getLevel();
  const classFeats = typeof CLASS_FEATURE_NAMES !== 'undefined' ? (CLASS_FEATURE_NAMES[cls.id] || []).filter(f => f.lv <= maxLv) : [];
  // 이 클래스 소속 서브클래스만 (타 클래스 잔류분 무시)
  const _stSub = (state.selectedSubclass && state.selectedSubclass.class_id === cls.id) ? state.selectedSubclass.id : null;
  const subId = _modalChoices?.doctrine || _modalChoices?.subclass || _stSub;
  const subFeats = (subId && (!SUBCLASS_DB.find(s => s.id === subId) || SUBCLASS_DB.find(s => s.id === subId).class_id === cls.id))
    ? (SUBCLASS_DB.find(s => s.id === subId)?.features || []).filter(f => f.lv <= maxLv) : [];

  // 1레벨 클래스 특성 + 2레벨 이상 전체를 다시 생성
  const allFeats = [...classFeats, ...subFeats].sort((a, b) => a.lv - b.lv || a.name_ko.localeCompare(b.name_ko));
  const featsByLv = {};
  allFeats.forEach(f => { (featsByLv[f.lv] = featsByLv[f.lv] || []).push(f); });

  // 발전 표 갱신 (레벨 변경 시 미래 레벨 시각 구분 반영)
  const progTable = document.getElementById('class-progression-table');
  if (progTable && cls) {
    progTable.outerHTML = _buildClassProgressionTable(cls);
  }

  // 기존 동적 블록 제거 (class-feat-dynamic 클래스)
  container.querySelectorAll('.cfp-dynamic').forEach(el => el.remove());

  const _inlineDeity = _classHasInlineDeity(cls);
  const _gm = _modalGrantMap(cls);   // 선택한(tentative) 서브클래스 부여를 데이터에서 직접
  // 1레벨 클래스 특성 블록 추가 (서브클래스 특성 + 선택 UI 담당분은 제외 — 중복 렌더 방지)
  const lv1Feats = (featsByLv[1] || []).filter(f => (!subFeats.includes(f) || f.lv !== 1) && !_featInChoiceUI(f, _inlineDeity));
  let lv1Html = '';
  lv1Feats.forEach(f => {
    lv1Html += `<div class="cfp-dynamic">${_classFeatureBlock('⚡', f.name_ko, f.name_en, () => {
      return (f.desc ? `<div class="cfb-desc">${resolveDescRefs(f.desc)}</div>` : '') + _classBlockGrantsHtml(f, _gm) + _classFeatureChoiceHtml(f);
    }, false, true)}</div>`;
  });

  // 2레벨 이상 블록
  let otherHtml = '';
  Object.keys(featsByLv).map(Number).filter(lv => lv > 1).sort((a, b) => a - b).forEach(lv => {
    const lvFeats = featsByLv[lv].filter(f => !_featInChoiceUI(f, _inlineDeity));
    const _blessF = _inlineDeity && (featsByLv[lv] || []).find(f => (f.slug || f.id) === 'blessing-of-the-devoted');
    if (!lvFeats.length && !_blessF) return;
    otherHtml += `<div class="cfp-dynamic">${_classLevelHeader(lv)}`;
    lvFeats.forEach(f => {
      const isSub = subFeats.includes(f);
      otherHtml += _classFeatureBlock('⚡', f.name_ko, f.name_en, () => {
        return (f.desc ? `<div class="cfb-desc">${resolveDescRefs(f.desc)}</div>` : '') + _classBlockGrantsHtml(f, _gm) + _classFeatureChoiceHtml(f);
      }, isSub, true);
    });
    if (_blessF) otherHtml += _classFeatureBlock('🎁', _blessF.name_ko, _blessF.name_en, () => _choiceCardBody('blessing-of-the-devoted', _championBlessingControlHtml(state.championBlessing || '')), false, false);
    otherHtml += `</div>`;
  });

  container.insertAdjacentHTML('beforeend', lv1Html + otherHtml);
}

// ── 서브클래스 특성을 서브클래스 블록 안에 렌더링 (정규화된 SUBCLASS_DB.granted_*) ──

// ── 빌더에서 클래스 특성 클릭 시 → 클래스 모달 열기 + 스크롤 ──
function openClassModalAtLevel(targetLv) {
  if (!state.selectedClass) return;
  openModal('class');
  // 현재 클래스를 자동 선택 (FVTT 카탈로그)
  const cls = (typeof PF2eClass !== 'undefined' && PF2eClass.getClassLegacy) ? PF2eClass.getClassLegacy(state.selectedClass.id) : null;
  if (!cls) return;
  modalSelected = cls;
  showItemDetail(cls);
  // detail-open 활성화 (모바일 포함)
  const body = document.getElementById('modal-body');
  if (body) body.classList.add('detail-open');
  // 스크롤: 약간의 지연 후 해당 레벨로 이동
  setTimeout(() => {
    const target = document.getElementById('class-lv-' + targetLv);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 100);
}

// ── 클레릭 전용 UI: 교리 + 신격 + 신성 원천 ──
function _buildClericChoicesUI() {
  // 클레릭은 신격·교리·성별화·신성원천·기술훈련을 전부 1레벨 독립 슬롯(renderGrowthPlan)에서 선택 →
  //   클래스 모달에서는 아무 것도 안 고름. 모달 확정 검증/커밋 대상에서 빠지도록 관련 _modalChoices 비활성.
  _modalChoices.doctrine = undefined;
  _modalChoices.deity = undefined;
  _modalChoices.sanctification = undefined;
  _modalChoices.divineFont = undefined;
  _modalChoices.subclass = undefined;
  _modalChoices.trainableSkills = [];
  _modalChoices.trainableBase = 0;
  return '';
}

// 선택 특성 카드 본문 = 특성 설명(재주 카탈로그 = data/store/feats.json 단일소스, class_progression엔 desc 없음) + 선택 컨트롤.
function _choiceCardBody(slug, controlHtml) {
  const fo = (typeof getFeat === 'function') ? getFeat(slug) : null;
  const d = fo && (fo.desc || fo.summary) ? (fo.desc || fo.summary) : '';
  const descHtml = d ? `<div class="cfb-desc" style="margin-bottom:8px;">${typeof resolveDescRefs === 'function' ? resolveDescRefs(d) : d}</div>` : '';
  return descHtml + (controlHtml || '');
}

// 신성(클레릭) 특성 카드 본문 — 신격 인라인 선택 + 신격 정보/주문 박스(아이콘) + 성별화.
//   신격은 _modalChoices.deity(tentative)로, 모달 확정 시 state.deity로 커밋(기존 흐름 재사용).
function _clericDeityControlHtml(savedSanct) {
  const savedDeity = state.deity || '';
  _modalChoices.deity = savedDeity || undefined;   // 있으면 복원, 없으면 미필수(undefined) — 미선택 플로우 허용
  const all = (typeof _allDeities === 'function') ? _allDeities() : [];
  const opts = all.slice().sort((a, b) => (a.name_ko || '').localeCompare(b.name_ko || '', 'ko'))
    .map(d => `<option value="${d.id}"${d.id === savedDeity ? ' selected' : ''}>${d.name_ko} (${d.name_en})</option>`).join('');
  const curD = savedDeity ? _getDeity(savedDeity) : null;
  _setSanctChoice(curD, savedSanct);   // 성별화 = 신격이 결정(단일/없음=고정, 2택=선택). _modalChoices.sanctification 세팅.
  return `<div style="font-size:9px;color:var(--text2);margin-bottom:6px;">신격을 고르면 기술·무기 숙련·신격 주문·성별화가 정해집니다. (성별화는 신격 설명 안에 표시)</div>
    <select id="cls-deity" onchange="_onClericDeityChange(this.value)" style="${_selStyle}">
      <option value="">— 신격 선택 —</option>${opts}
    </select>
    <div id="cls-deity-info" style="margin-top:8px;">${_deityBoxHtml(curD, _modalChoices.sanctification || '')}</div>`;
}

// 성별화(Sanctification) = 신격이 결정. 단일/없음이면 고정, 2택이면 사용자 선택(신성/불경).
//   _modalChoices.sanctification: 단일→그 값, 2택→저장값 or '' (미선택=확정 차단), 없음→undefined(미필수).
function _setSanctChoice(d, savedSanct) {
  const opts = (d && d.sanctification) || [];
  if (opts.length === 1) _modalChoices.sanctification = opts[0];   // 신격이 강제(고정) — 무효 불가
  // 2택 이상: 저장값 유지(신격과 안 맞아도 지우지 않음 → 불일치 플래그로 처리, B안). 미선택은 ''.
  else if (opts.length >= 2) _modalChoices.sanctification = savedSanct || '';
  else _modalChoices.sanctification = undefined;   // 신격이 성별화 없음
}

// 주문 호버 툴팁(title) — 행동/사거리/특성 + 설명 발췌(평문). 신격 주문·신성 원천 주문 공용.
function _spellTipAttr(sp) {
  if (!sp) return '';
  const meta = [sp.actions ? ('행동 ' + sp.actions) : '', sp.range ? ('사거리 ' + sp.range) : '', (sp.traits || []).slice(0, 4).join(', ')].filter(Boolean).join(' · ');
  const body = (sp.desc || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
  const txt = (meta ? meta + '\n' : '') + body.slice(0, 300) + (body.length > 300 ? '…' : '');
  return txt.replace(/"/g, '&quot;');
}

// 신격 정보/주문 박스(아이콘 포함) — 인라인 카드·재렌더·재주 탭 공용(일관 양식).
//   설명(desc)·성별화(sanctification)·신격 주문(클릭 설명)을 한 박스에 통합.
//   readonly=true → 재주 탭 표시용(성별화 편집 select 대신 확정값 평문).
//   hideSanct=true → 성별화 블록 숨김(챔피언: 신격∩원인 제약을 별도 카드로 표시).
function _deityBoxHtml(d, savedSanct, readonly, hideSanct) {
  if (!d) return `<div style="font-size:10px;color:var(--text2);padding:6px 8px;background:var(--bg4);border-radius:4px;">신격을 선택하면 설명·영역·선호무기·성별화·신격 주문이 표시됩니다.</div>`;
  const _skMap = {society:'사회',deception:'기만',athletics:'운동',acrobatics:'곡예',survival:'생존',intimidation:'위협',medicine:'의학',arcana:'주문학',stealth:'은신',crafting:'제작',nature:'자연학',religion:'종교학',occultism:'오컬티즘',diplomacy:'외교',performance:'공연',thievery:'도둑질'};
  const skillName = d.skill_ko || _skMap[d.skill] || d.skill || '—';
  const doms = (d.domains_ko && d.domains_ko.length ? d.domains_ko : (d.domains || [])).join(', ') || '—';
  const di = (typeof iconImg === 'function' && iconImg('deity', d)) || '';
  const diHtml = (di && String(di).indexOf('<') === 0) ? di : '<span class="gcf-emoji">🙏</span>';
  // 성별화 — 신격이 결정. 단일/없음=평문, 2택=선택(재주 탭=확정값 평문, 모달=인라인 select).
  const sOpts = d.sanctification || [];
  const _sLabel = (o) => o === 'holy' ? '신성 (Holy)' : '불경 (Unholy)';
  const _sanctInvalid = savedSanct && sOpts.length && !sOpts.includes(savedSanct);   // 신격과 안 맞는 성별화(B안: 유지+플래그)
  const _sanctFlag = _sanctInvalid ? `<div style="font-size:10px;color:#ff9800;margin-top:2px;">⚠ 선행조건 불일치 — 이 신격은 「${_sLabel(savedSanct)}」을 허용하지 않습니다. 효과 미적용, 다시 골라주세요.</div>` : '';
  let sanctHtml;
  if (sOpts.length === 0) sanctHtml = `<div style="font-size:10px;margin-top:2px;"><b>✨ 성별화:</b> 없음</div>`;
  else if (sOpts.length === 1) sanctHtml = `<div style="font-size:10px;margin-top:2px;"><b>✨ 성별화:</b> ${_sLabel(sOpts[0])} <span style="color:var(--text2);">— 신격이 요구(고정)</span></div>`;
  else if (readonly) sanctHtml = `<div style="font-size:10px;margin-top:2px;"><b>✨ 성별화:</b> ${savedSanct ? (_sLabel(savedSanct) + (_sanctInvalid ? ' <span style="color:#ff9800;">(불일치)</span>' : '')) : '<span style="color:#ff9800;">⚠ 미선택</span>'}</div>${_sanctFlag}`;
  else sanctHtml = `<div style="font-size:10px;margin-top:4px;"><b>✨ 성별화:</b> 신성·불경 중 선택
      <select id="cls-sanct" onchange="_modalChoices.sanctification=this.value;_validateInitialChoices()" style="${_selStyle}display:inline-block;width:auto;margin-left:4px;vertical-align:middle;">
        <option value=""${!savedSanct ? ' selected' : ''}>— 선택 —</option>
        ${sOpts.map(o => `<option value="${o}"${o === savedSanct ? ' selected' : ''}>${_sLabel(o)}</option>`).join('')}
        ${_sanctInvalid ? `<option value="${savedSanct}" selected>${_sLabel(savedSanct)} (불일치)</option>` : ''}
      </select></div>${_sanctFlag}`;
  // 신격 주문 — 아이콘 + 클릭(desc-ref 떠 있는 팝업)으로 주문 정보. 모달·재주 탭 공용(모달-overlay 미간섭).
  const spEntries = Object.entries(d.spells_slug || {}).sort((a, b) => (+a[0]) - (+b[0]));
  const spHtml = spEntries.length ? `<div style="margin-top:6px;"><div style="font-size:9px;color:var(--text2);margin-bottom:3px;">신격 주문 <span style="opacity:0.7;">(클릭하면 주문 정보)</span></div>${spEntries.map(([rank, slug]) => {
    const sp = (typeof getSpell === 'function') ? getSpell(slug) : null;
    const si = (sp && typeof iconImg === 'function' && iconImg('spell', sp)) || '';
    const siHtml = (si && String(si).indexOf('<') === 0) ? si : '<span class="gcf-emoji">✨</span>';
    const nm = sp ? (sp.name_ko || sp.name_en) : slug;
    return `<div class="gcf-grant" style="cursor:pointer;"><span class="gcf-gic">${siHtml}</span><span class="gcf-gname desc-ref" data-ref-type="spell" data-ref-key="${String(slug).replace(/"/g,'&quot;')}">${nm}</span><span class="gcf-gbadge">${rank}랭크</span></div>`;
  }).join('')}</div>` : '';
  // 신격 설명(flavor) — 기본 펼침(open). 원하면 접을 수 있는 details 유지.
  const descHtml = d.desc ? `<details open style="margin-top:6px;"><summary style="cursor:pointer;font-size:9px;color:var(--text2);outline:none;">📜 신격 설명</summary><div style="font-size:10px;line-height:1.6;margin-top:4px;max-height:280px;overflow:auto;padding-right:4px;">${d.desc}</div></details>` : '';
  return `<div style="padding:8px 10px;background:var(--bg4);border-radius:6px;border-left:2px solid var(--accent);">
    <div style="display:flex;align-items:center;gap:6px;font-weight:600;"><span class="gcf-gic">${diHtml}</span><span>${d.name_ko} <span style="color:var(--text2);font-size:10px;font-weight:400;">${d.name_en || ''}</span></span></div>
    <div style="font-size:10px;margin-top:4px;"><b>영역:</b> ${doms}</div>
    <div style="font-size:10px;">📖 ${skillName} · ⚔ ${weaponRefHtml(d.weapon, true)}</div>
    ${hideSanct ? '' : sanctHtml}
    ${spHtml}
    ${descHtml}
  </div>`;
}

// 신성한 샘 특성 카드 본문 — 신격의 신성 원천에 맞춰 제한된 치유/해악 선택(#cls-font-wrap로 신격 변경 시 갱신).
function _clericFontControlHtml(savedFont) {
  const d = _modalChoices.deity ? _getDeity(_modalChoices.deity) : (state.deity ? _getDeity(state.deity) : null);
  return `<div id="cls-font-wrap">${_fontOptionsHtml(d, savedFont)}</div>`;
}

// 신성 원천 선택지 = 신격 폰트(heal/harm/양쪽)로 강제 제한. 신격 없으면 비활성.
function _fontOptionsHtml(d, savedFont) {
  if (!d) { _modalChoices.divineFont = undefined; return `<div style="font-size:10px;color:var(--text2);padding:6px 8px;background:var(--bg4);border-radius:4px;">먼저 <b>신성(클레릭)</b>에서 신격을 선택하세요. 신성 원천(치유/해악)은 신격이 허용하는 것만 고를 수 있습니다.</div>`; }
  const fonts = d.font || [];
  const _fLabel = (v) => v === 'heal' ? '치유 (Heal)' : '해악 (Harm)';
  const _fontInvalid = savedFont && fonts.length && !fonts.includes(savedFont);   // 신격이 허용 안 하는 폰트(B안: 유지+플래그)
  const _fontFlag = _fontInvalid ? `<div style="font-size:10px;color:#ff9800;margin-top:4px;">⚠ 선행조건 불일치 — 이 신격은 「${_fLabel(savedFont)}」을 허용하지 않습니다. 효과 미적용, 다시 골라주세요.</div>` : '';
  let cur = (savedFont && fonts.includes(savedFont)) ? savedFont : '';
  let inner;
  if (_fontInvalid) {
    // 무효값 유지: 신격 허용 옵션 + 무효값(불일치)을 함께 노출, 무효값 선택 상태.
    _modalChoices.divineFont = savedFont;
    inner = `<select id="cls-font" onchange="_onClericFontChange(this.value)" style="${_selStyle}">
      <option value="">— 선택 —</option>
      ${fonts.includes('heal') ? `<option value="heal">치유 (Heal)</option>` : ''}
      ${fonts.includes('harm') ? `<option value="harm">해악 (Harm)</option>` : ''}
      <option value="${savedFont}" selected>${_fLabel(savedFont)} (불일치)</option>
    </select>`;
  } else if (fonts.length === 1) {
    cur = fonts[0]; _modalChoices.divineFont = cur;
    inner = `<select disabled style="${_selStyle}opacity:0.7;"><option>${_fLabel(cur)}</option></select>
      <div style="font-size:9px;color:var(--text2);margin-top:2px;">이 신격은 ${cur === 'heal' ? '치유' : '해악'}만 제공합니다.</div>`;
  } else {
    _modalChoices.divineFont = cur || undefined;
    inner = `<select id="cls-font" onchange="_onClericFontChange(this.value)" style="${_selStyle}">
      <option value="">— 선택 —</option>
      ${fonts.includes('heal') ? `<option value="heal"${cur === 'heal' ? ' selected' : ''}>치유 (Heal)</option>` : ''}
      ${fonts.includes('harm') ? `<option value="harm"${cur === 'harm' ? ' selected' : ''}>해악 (Harm)</option>` : ''}
    </select>`;
  }
  return `${inner}${_fontFlag}<div id="cls-font-info" style="font-size:10px;color:var(--text2);margin-top:6px;line-height:1.5;">${(cur && !_fontInvalid) ? _fontSpellBoxHtml(cur) : ''}</div>`;
}

// 신성 원천 결과 주문 박스(아이콘) — 치유/해악.
function _fontSpellBoxHtml(val) {
  const sp = (typeof getSpell === 'function') ? getSpell(val) : null;
  if (!sp) return '';
  const si = (typeof iconImg === 'function' && iconImg('spell', sp)) || '';
  const siHtml = (si && String(si).indexOf('<') === 0) ? si : '<span class="gcf-emoji">✨</span>';
  return `<div style="padding:6px 8px;background:var(--bg4);border-radius:6px;border-left:2px solid var(--accent);">
    <div class="desc-ref" data-ref-type="spell" data-ref-key="${String(val).replace(/"/g,'&quot;')}" style="display:flex;align-items:center;gap:6px;font-weight:600;cursor:pointer;"><span class="gcf-gic">${siHtml}</span><span>${sp.name_ko} <span style="color:var(--text2);font-weight:400;font-size:10px;">${sp.name_en || ''}</span></span></div>
    <div style="font-size:10px;color:var(--text2);margin-top:4px;line-height:1.6;">매일 최고 랭크 ${val === 'heal' ? '치유' : '해악'} 주문 슬롯 <b>4개</b>(5레벨 5개, 15레벨 6개)를 추가로 얻습니다.</div>
  </div>`;
}

// ── 재주 탭용 읽기전용 표시 — 확정된 신격/성별화·신성 원천을 특성 카드 안에 노출 ──
//   커밋 상태(state.deity/sanctification/divineFont)를 읽어 모달과 동일 양식으로 표시(readonly).
function _deityFeatDisplayHtml() {
  const d = state.deity ? _getDeity(state.deity) : null;
  if (!d) return `<div style="font-size:11px;color:#ff9800;margin-top:8px;">⚠ 신격 미선택 — 성장 계획에서 신격을 골라주세요.</div>`;
  return `<div style="margin-top:8px;">${_deityBoxHtml(d, state.sanctification || '', true)}</div>`;
}
function _fontFeatDisplayHtml() {
  const val = state.divineFont;
  if (!val) return `<div style="font-size:11px;color:#ff9800;margin-top:8px;">⚠ 신성 원천 미선택 — 성장 계획에서 치유/해악을 골라주세요.</div>`;
  const invalid = state._invalidChoices && state._invalidChoices.divineFont;   // 신격과 불일치(B안) → 효과 보류 + 플래그
  const flag = invalid ? `<div style="font-size:11px;color:#ff9800;margin-top:4px;">⚠ 선행조건 불일치 — 현재 신격이 이 신성 원천을 허용하지 않아 효과(추가 슬롯·주문)가 적용되지 않습니다.</div>` : '';
  return `<div style="margin-top:8px;"><div style="font-size:10px;color:var(--text2);margin-bottom:4px;"><b>신성 원천:</b> ${val === 'heal' ? '치유 (Heal)' : '해악 (Harm)'}${invalid ? ' <span style="color:#ff9800;">(불일치)</span>' : ''}</div>${flag}${invalid ? '' : _fontSpellBoxHtml(val)}</div>`;
}
// 재주 탭 — 챔피언 헌신 주문(선택한 영혼의 방패/안수치료/공허의 손길) 표시.
function _devotionFeatDisplayHtml() {
  const val = state.devotionSpell;
  if (!val) return `<div style="font-size:11px;color:#ff9800;margin-top:8px;">⚠ 헌신 주문 미선택 — 클래스 모달에서 영혼의 방패/안수치료/공허의 손길 중 하나를 고르세요.</div>`;
  return `<div style="margin-top:8px;">${_champDevotionSpellBox(val)}</div>`;
}

// 신격 변경 시 신성한 샘 카드(폰트 허용치) 갱신.
function _refreshFontWrap() {
  const w = document.getElementById('cls-font-wrap');
  if (w) w.innerHTML = _fontOptionsHtml(_modalChoices.deity ? _getDeity(_modalChoices.deity) : null, _modalChoices.divineFont || '');
}


function _onClericDeityChange(id) {
  _modalChoices.deity = id || undefined;
  const d = id ? _getDeity(id) : null;
  // B안: 신격이 바뀌어도 성별화·신성원천을 강제로 지우지 않음 — 유지하고, 새 신격과 안 맞으면
  //   각 카드에서 「선행조건 불일치」로 표시(효과는 커밋 후 recalcAll이 보류). 강제 고정(1택)만 반영.
  _setSanctChoice(d, _modalChoices.sanctification || '');
  const info = document.getElementById('cls-deity-info');
  if (info) info.innerHTML = _deityBoxHtml(d, _modalChoices.sanctification || '');   // 설명·성별화·주문(호버) 통합 박스
  _refreshFontWrap();   // 폰트 카드도 저장값 유지 + 불일치 플래그(_fontOptionsHtml에서 처리)
  _validateInitialChoices();
}

function _onClericFontChange(val) {
  _modalChoices.divineFont = val || undefined;
  const info = document.getElementById('cls-font-info');
  if (info) info.innerHTML = val ? _fontSpellBoxHtml(val) : '';   // 아이콘 포함 결과 주문 박스
  _validateInitialChoices();
}

// ══ 챔피언(PC2): 신격(deity-champion) + 성별화(신격∩원인) + 헌신 주문 ══
//   신격 선택은 클레릭과 평행(deity-champion 특성). 차이: 챔피언은 무기 숙련이 아니라 신성 무기,
//   성별화는 신격과 '원인'이 함께 제약(원인별 holy/unholy 요구 = FVTT otherTags 정본),
//   헌신 주문은 영혼의 방패(항상) / 안수치료(치유 폰트) / 공허의 손길(해악 폰트) 택1.
function _clericDeityIsChampion() { return state.selectedClass?.id === 'champion'; }

function _championDeityControlHtml(savedSanct) {
  const savedDeity = state.deity || '';
  _modalChoices.deity = savedDeity || '';   // 챔피언은 신격 필수(빈값=확정 차단)
  const all = (typeof _allDeities === 'function') ? _allDeities() : [];
  const opts = all.slice().sort((a, b) => (a.name_ko || '').localeCompare(b.name_ko || '', 'ko'))
    .map(d => `<option value="${d.id}"${d.id === savedDeity ? ' selected' : ''}>${d.name_ko} (${d.name_en})</option>`).join('');
  const curD = savedDeity ? _getDeity(savedDeity) : null;
  _champSetSanct(savedSanct);
  return `<div style="font-size:9px;color:var(--text2);margin-bottom:6px;">신격을 고르면 신성 기술 숙련·신격 주문·신성 무기·성별화가 정해집니다. (성별화는 신격과 원인이 함께 제약)</div>
    <select id="cls-deity" onchange="_onChampionDeityChange(this.value)" style="${_selStyle}">
      <option value="">— 신격 선택 —</option>${opts}
    </select>
    <div id="cls-deity-info" style="margin-top:8px;">${_deityBoxHtml(curD, '', false, true)}</div>
    <div id="cls-champ-sanct" style="margin-top:8px;">${_champSanctHtml()}</div>`;
}

// 챔피언 성별화 가용치 = 신격 성별화(없음/단일/2택) ∩ 원인 요구(holy/unholy/무관).
function _champSanctOptions() {
  const d = _modalChoices.deity ? _getDeity(_modalChoices.deity) : null;
  const cause = (_modalChoices.subclass && typeof SUBCLASS_DB !== 'undefined') ? SUBCLASS_DB.find(s => s.id === _modalChoices.subclass) : null;
  const deityOpts = (d && d.sanctification) || [];        // []=신격이 신성/불경 없음(neither)
  const causeReq = (cause && cause.sanctification) || []; // []=원인 무관(양쪽 허용)
  const hasCause = !!cause;
  let allowed;
  if (!deityOpts.length) allowed = [];
  else if (!causeReq.length) allowed = deityOpts.slice();
  else allowed = deityOpts.filter(o => causeReq.includes(o));
  return { d, allowed, deityOpts, causeReq, cause, hasCause };
}

function _champSetSanct(saved) {
  const { d, allowed, deityOpts, causeReq, hasCause } = _champSanctOptions();
  if (!d) { _modalChoices.sanctification = ''; return; }   // 신격 미선택 → 차단
  const conflict = hasCause && causeReq.length && (!deityOpts.length || !causeReq.some(x => deityOpts.includes(x)));
  if (conflict) { _modalChoices.sanctification = ''; return; }
  if (!deityOpts.length) { _modalChoices.sanctification = undefined; return; }   // neither(유효)
  if (allowed.length === 1) { _modalChoices.sanctification = allowed[0]; return; }
  if (allowed.length >= 2) { _modalChoices.sanctification = (saved && allowed.includes(saved)) ? saved : ''; return; }
  _modalChoices.sanctification = undefined;
}

function _champSanctHtml() {
  const lbl = o => o === 'holy' ? '신성 (Holy)' : '불경 (Unholy)';
  const { d, allowed, deityOpts, causeReq, cause, hasCause } = _champSanctOptions();
  if (!d) return `<div style="font-size:10px;color:var(--text2);">✨ 성별화: 신격을 먼저 선택하세요.</div>`;
  const conflict = hasCause && causeReq.length && (!deityOpts.length || !causeReq.some(x => deityOpts.includes(x)));
  if (conflict) return `<div style="font-size:10px;color:#f44336;">⚠ 성별화 충돌 — 「${cause.name_ko}」 원인은 ${causeReq.map(lbl).join('·')}가 필요하지만 이 신격은 제공하지 않습니다. 다른 신격이나 원인을 고르세요.</div>`;
  if (!deityOpts.length) return `<div style="font-size:10px;"><b>✨ 성별화:</b> 없음 (neither) <span style="color:var(--text2);">— 이 신격은 신성/불경이 없습니다</span></div>`;
  if (allowed.length === 1) {
    const src = (hasCause && causeReq.length === 1) ? '원인이 요구' : '신격이 요구';
    return `<div style="font-size:10px;"><b>✨ 성별화:</b> ${lbl(allowed[0])} <span style="color:var(--text2);">— ${src}(고정)</span></div>`;
  }
  const cur = _modalChoices.sanctification || '';
  return `<div style="font-size:10px;"><b>✨ 성별화:</b> 신성·불경 중 선택
    <select id="cls-champ-sanct-sel" onchange="_modalChoices.sanctification=this.value;_validateInitialChoices()" style="${_selStyle}display:inline-block;width:auto;margin-left:4px;vertical-align:middle;">
      <option value=""${!cur ? ' selected' : ''}>— 선택 —</option>
      ${allowed.map(o => `<option value="${o}"${o === cur ? ' selected' : ''}>${lbl(o)}</option>`).join('')}
    </select></div>`;
}

function _onChampionDeityChange(id) {
  _modalChoices.deity = id || '';
  const d = id ? _getDeity(id) : null;
  _champSetSanct(_modalChoices.sanctification || '');
  const info = document.getElementById('cls-deity-info');
  if (info) info.innerHTML = _deityBoxHtml(d, '', false, true);
  const sw = document.getElementById('cls-champ-sanct');
  if (sw) sw.innerHTML = _champSanctHtml();
  _refreshChampDevotion();
  _validateInitialChoices();
}

// 헌신 주문 선택 — 영혼의 방패 + 신격 폰트(치유→안수치료 / 해악→공허의 손길).
function _championDevotionControlHtml(savedDevotion) {
  _modalChoices.devotionSpell = _clericDeityIsChampion() ? (savedDevotion || '') : '';
  return `<div id="cls-devotion-wrap">${_devotionOptionsHtml(_modalChoices.deity ? _getDeity(_modalChoices.deity) : null, _modalChoices.devotionSpell || '')}</div>`;
}
function _devotionOptionsHtml(d, saved) {
  const fonts = (d && d.font) || [];
  const opts = [{ v: 'shields-of-the-spirit', label: '영혼의 방패 (Shields of the Spirit)' }];
  if (fonts.includes('heal')) opts.push({ v: 'lay-on-hands', label: '안수치료 (Lay on Hands)' });
  if (fonts.includes('harm')) opts.push({ v: 'touch-of-the-void', label: '공허의 손길 (Touch of the Void)' });
  const cur = (saved && opts.some(o => o.v === saved)) ? saved : '';
  _modalChoices.devotionSpell = cur || '';
  const sel = `<select id="cls-devotion" onchange="_onChampionDevotionChange(this.value)" style="${_selStyle}">
      <option value="">— 선택 —</option>
      ${opts.map(o => `<option value="${o.v}"${o.v === cur ? ' selected' : ''}>${o.label}</option>`).join('')}
    </select>`;
  const hint = !d ? `<div style="font-size:9px;color:var(--text2);margin-top:2px;">신격을 고르면 그 신격의 폰트에 따라 안수치료(치유)/공허의 손길(해악)도 선택할 수 있습니다.</div>` : '';
  return `${sel}<div id="cls-devotion-info" style="margin-top:6px;">${cur ? _champDevotionSpellBox(cur) : ''}</div>${hint}`;
}
function _champDevotionSpellBox(slug) {
  const sp = (typeof getSpell === 'function') ? getSpell(slug) : null;
  if (!sp) return '';
  const si = (typeof iconImg === 'function' && iconImg('spell', sp)) || '';
  const siHtml = (si && String(si).indexOf('<') === 0) ? si : '<span class="gcf-emoji">✨</span>';
  return `<div style="padding:6px 8px;background:var(--bg4);border-radius:6px;border-left:2px solid var(--accent);">
    <div class="desc-ref" data-ref-type="spell" data-ref-key="${String(slug).replace(/"/g, '&quot;')}" style="display:flex;align-items:center;gap:6px;font-weight:600;cursor:pointer;"><span class="gcf-gic">${siHtml}</span><span>${sp.name_ko} <span style="color:var(--text2);font-weight:400;font-size:10px;">${sp.name_en || ''}</span></span></div>
    <div style="font-size:10px;color:var(--text2);margin-top:4px;line-height:1.6;">헌신 주문(집중 주문) — 집중 점수 1점으로 시전, 재충전(Refocus)으로 회복.</div>
  </div>`;
}
function _onChampionDevotionChange(val) {
  _modalChoices.devotionSpell = val || '';
  const info = document.getElementById('cls-devotion-info');
  if (info) info.innerHTML = val ? _champDevotionSpellBox(val) : '';
  _validateInitialChoices();
}
function _refreshChampDevotion() {
  const w = document.getElementById('cls-devotion-wrap');
  if (w) w.innerHTML = _devotionOptionsHtml(_modalChoices.deity ? _getDeity(_modalChoices.deity) : null, _modalChoices.devotionSpell || '');
}

// ── 챔피언 헌신자의 축복(Blessing of the Devoted, 3레벨 택1) ──
//   원인(1레벨 서브클래스)과 별개의 선택 특성. 정본 3축복 = 축복받은 무장/방패/신속함. state.championBlessing에 저장.
const _CHAMP_BLESSINGS = [
  { v: 'blessed-armament', label: '축복받은 무장 (Blessed Armament)', desc: '무기 또는 강력한 일격의 손보호대 하나를 선택합니다. 그 무장의 <b>치명타 전문화</b> 효과를 얻고, 원하는 속성 룬(공포·유령 접촉·귀환·변형·활력 중 하나)을 부여합니다. 매일 준비 때 무장·룬을 바꿀 수 있습니다.' },
  { v: 'blessed-shield', label: '축복받은 방패 (Blessed Shield)', desc: '손에 든 방패가 <b>최하급 강화 룬</b>을 얻고, 레벨에 따라 강화 룬 등급이 오릅니다(7=하급·10=중급·13=상급·16=최상급·19=지고). 이미 해당 강화 룬이 있거나 같은 레벨의 견고한 방패라면 대신 방패의 <b>강도 +1</b>.' },
  { v: 'blessed-swiftness', label: '축복받은 신속함 (Blessed Swiftness)', desc: '이동 속도에 <b>+5피트 상태 보너스</b>(탑승 중이면 탈것이 얻습니다). 또한 챔피언 오라 내 아군의 이동이 적의 반응을 유발할 때, 그 아군은 반응에 대한 모든 방어에 <b>+2 상태 보너스</b>를 얻습니다.' },
];
function _championBlessingControlHtml(saved) {
  _modalChoices.championBlessing = _clericDeityIsChampion() ? (saved || '') : '';
  const cur = _modalChoices.championBlessing;
  const sel = `<select id="cls-blessing" onchange="_onChampionBlessingChange(this.value)" style="${_selStyle}">
      <option value="">— 선택 —</option>
      ${_CHAMP_BLESSINGS.map(o => `<option value="${o.v}"${o.v === cur ? ' selected' : ''}>${o.label}</option>`).join('')}
    </select>`;
  return `<div style="font-size:9px;color:var(--text2);margin-bottom:4px;">3레벨에 얻는 특성 — 축복 하나를 선택합니다(원인과 별개).</div>${sel}<div id="cls-blessing-info" style="margin-top:6px;">${cur ? _champBlessingBox(cur) : ''}</div>`;
}
function _champBlessingBox(slug) {
  const b = _CHAMP_BLESSINGS.find(o => o.v === slug); if (!b) return '';
  return `<div style="padding:6px 8px;background:var(--bg4);border-radius:6px;border-left:2px solid var(--accent);">
    <div style="font-weight:600;">${b.label}</div>
    <div style="font-size:10px;color:var(--text2);margin-top:4px;line-height:1.6;">${b.desc}</div>
  </div>`;
}
function _onChampionBlessingChange(val) {
  _modalChoices.championBlessing = val || '';
  const info = document.getElementById('cls-blessing-info');
  if (info) info.innerHTML = val ? _champBlessingBox(val) : '';
}

// ── 범용 서브클래스 선택 UI (클레릭 제외) ──
function _buildSubclassChoiceUI(classId, label, subs, preHtml) {
  // ⚠ 현재 선택된 서브클래스가 '이 클래스(subs)' 소속일 때만 복원 — 타 클래스 서브클래스가
  //    잔류해 _restoreInitialChoicesUI가 엉뚱한 특성(예: 클레릭 영역 입문)을 렌더하던 버그 방지
  const _curSub = state.selectedSubclass?.id || '';
  const _savedSub = subs.some(s => s.id === _curSub) ? _curSub : '';
  _modalChoices.subclass = _savedSub;
  // 다른 모달 특성과 동일한 카드(.cfb-card) 형식 — 선택 드롭다운을 카드 본문에 넣음(위젯/카드 통일).
  //   preHtml = 선택 전에 읽을 안내(소서러 혈통 용어 설명 등) → 드롭다운 '위'에 항상 노출.
  const inner = `${preHtml || ''}<select id="cls-subclass" onchange="_onSubclassChange(this.value)" style="${_selStyle}">
      <option value="">— 선택 —</option>
      ${subs.map(s => `<option value="${s.id}"${s.id === _savedSub ? ' selected' : ''}>${s.name_ko} (${s.name_en})</option>`).join('')}
    </select>
    <div id="cls-subclass-info" style="font-size:11px;color:var(--text2);margin-top:6px;line-height:1.6;"></div>`;
  return _classFeatureBlock('⚙', label, '', () => inner, false, false);
}

// 소서러 혈통 표본/원소/지니 유형 선택 UI (드라코닉=전통+2번째 기술 결정, 원소=피해속성, 지니=유형).
//   BLOODLINE_DB[blId].exemplars가 있을 때만. 없으면 '' (고정 전통 혈통은 선택 불필요).
function _bloodlineExemplarHtml(blId) {
  const bl = (typeof BLOODLINE_DB !== 'undefined') ? BLOODLINE_DB[blId] : null;
  if (!bl || !bl.exemplars || !bl.exemplars.length) return '';
  const LABEL = { 'bloodline-draconic': '드라코닉 표본', 'bloodline-elemental': '원소', 'bloodline-genie': '지니 유형' };
  const label = LABEL[blId] || '표본';
  const cur = _modalChoices.bloodlineExemplar || '';
  const _skKo = sk => (typeof SKILLS !== 'undefined' ? (SKILLS.find(s => s.id === sk)?.name || sk) : sk);
  const opts = bl.exemplars.map(e => {
    const meta = [e.tradition ? '전통 ' + e.tradition : '', e.skill ? '기술 ' + _skKo(e.skill) : '', e.damage ? '피해 ' + e.damage : ''].filter(Boolean).join(', ');
    return `<option value="${e.name_en}"${e.name_en === cur ? ' selected' : ''}>${e.name_ko}${meta ? ' — ' + meta : ''}</option>`;
  }).join('');
  return `<div style="margin-top:8px;padding:6px 8px;background:var(--bg4);border-radius:4px;border-left:2px solid var(--gold);">
    <div style="font-size:11px;font-weight:600;color:var(--text2);margin-bottom:4px;">${label} 선택</div>
    <select id="cls-bloodline-exemplar" onchange="_onBloodlineExemplar(this.value)" style="${_selStyle}">
      <option value="">— 선택 —</option>${opts}
    </select>
  </div>`;
}
function _onBloodlineExemplar(val) {
  _modalChoices.bloodlineExemplar = val || '';
  _renderSubclassInfo(_modalChoices.subclass);   // 드라코닉 표본 → 전통 줄 갱신
  _refreshClassFeaturesPreview();
  _validateInitialChoices();
}
// 혈통 desc 표시 정규화: 전통 줄을 데이터(BLOODLINE_DB.tradition)로 일관 재삽입(번역이 9/9로 반만 살려 불일치),
//   「부여된 주문」→「마법적 재능」 라벨 통일(가이드 용어와 일치). 소서러 혈통이 아니면 원본 그대로.
function _bloodlineDescHtml(sub, id) {
  let desc = (sub && sub.desc) || '';
  const bl = (typeof BLOODLINE_DB !== 'undefined') ? BLOODLINE_DB[id] : null;
  if (!bl) return desc;
  desc = desc.replace(/<p><strong>(?:주문 목록|전통)<\/strong>[^<]*<\/p>\s*/g, '');   // 기존 전통 줄 제거(라벨 혼용)
  desc = desc.replace(/<strong>부여된 주문<\/strong>/g, '<strong>마법적 재능</strong>');
  const TK = { arcane: '비전', divine: '신성', occult: '오컬트', primal: '원시' };
  let tradKo;
  if (bl.tradition && bl.tradition !== 'variable') tradKo = TK[bl.tradition] || bl.tradition;
  else {
    const ex = (bl.exemplars || []).find(e => e.name_en === _modalChoices.bloodlineExemplar);
    tradKo = (ex && ex.tradition) ? `${TK[ex.tradition] || ex.tradition} (표본: ${ex.name_ko})` : '표본 선택에 따라 결정';
  }
  const tline = `<p><strong>전통</strong> ${tradKo}</p>`;
  const m = desc.match(/^\s*<p>[\s\S]*?<\/p>/);   // 플레이버(첫 문단) 뒤에 전통 줄 삽입
  desc = m ? desc.slice(0, m[0].length) + tline + desc.slice(m[0].length) : tline + desc;
  return desc;
}
function _renderSubclassInfo(id) {
  const info = document.getElementById('cls-subclass-info');
  if (!info) return;
  const sub = (typeof SUBCLASS_DB !== 'undefined') ? SUBCLASS_DB.find(s => s.id === id) : null;
  info.innerHTML = sub ? `<div style="margin-top:4px;padding:6px 8px;background:var(--bg4);border-radius:4px;border-left:2px solid var(--accent);line-height:1.6;">${_bloodlineDescHtml(sub, id)}</div>${_bloodlineExemplarHtml(id)}` : '';
}
// 혈통을 고르기 전에 읽는 용어 설명(전통/혈통 기술/마법적 재능/혈통 주문/혈통 마법이 '무엇인지').
//   데이터 파생(BLOODLINE_GUIDE = 「혈통 항목 읽는 법」, bloodline-spells 항목). 소서러일 때만, 드롭다운 위에 항상 노출.
function _bloodlineGuideHtml(classId) {
  // 「항목 읽는 법」 안내 — 소서러=BLOODLINE_GUIDE(혈통), 오라클=MYSTERY_GUIDE(신비). 드롭다운 위 항상 노출.
  //   두 클래스가 같은 형식(term/def)이라 공용 렌더 하나로 처리(원칙#1: 중복 개발 금지).
  let guide = [];
  if (classId === 'sorcerer') guide = (typeof BLOODLINE_GUIDE !== 'undefined' && Array.isArray(BLOODLINE_GUIDE)) ? BLOODLINE_GUIDE : [];
  else if (classId === 'oracle') guide = (typeof MYSTERY_GUIDE !== 'undefined' && Array.isArray(MYSTERY_GUIDE)) ? MYSTERY_GUIDE : [];
  else if (classId === 'wizard') guide = (typeof WIZARD_SCHOOL_GUIDE !== 'undefined' && Array.isArray(WIZARD_SCHOOL_GUIDE)) ? WIZARD_SCHOOL_GUIDE : [];
  else if (classId === 'bard') guide = (typeof BARD_MUSE_GUIDE !== 'undefined' && Array.isArray(BARD_MUSE_GUIDE)) ? BARD_MUSE_GUIDE : [];
  else if (classId === 'witch') guide = (typeof WITCH_PATRON_GUIDE !== 'undefined' && Array.isArray(WITCH_PATRON_GUIDE)) ? WITCH_PATRON_GUIDE : [];
  else if (classId === 'druid') guide = (typeof DRUID_ORDER_GUIDE !== 'undefined' && Array.isArray(DRUID_ORDER_GUIDE)) ? DRUID_ORDER_GUIDE : [];
  else if (classId === 'ranger') guide = (typeof RANGER_EDGE_GUIDE !== 'undefined' && Array.isArray(RANGER_EDGE_GUIDE)) ? RANGER_EDGE_GUIDE : [];
  else if (classId === 'rogue') guide = (typeof ROGUE_RACKET_GUIDE !== 'undefined' && Array.isArray(ROGUE_RACKET_GUIDE)) ? ROGUE_RACKET_GUIDE : [];
  else if (classId === 'champion') guide = (typeof CHAMPION_CAUSE_GUIDE !== 'undefined' && Array.isArray(CHAMPION_CAUSE_GUIDE)) ? CHAMPION_CAUSE_GUIDE : [];
  else if (classId === 'barbarian') guide = (typeof BARBARIAN_INSTINCT_GUIDE !== 'undefined' && Array.isArray(BARBARIAN_INSTINCT_GUIDE)) ? BARBARIAN_INSTINCT_GUIDE : [];
  else if (classId === 'investigator') guide = (typeof INVESTIGATOR_METHODOLOGY_GUIDE !== 'undefined' && Array.isArray(INVESTIGATOR_METHODOLOGY_GUIDE)) ? INVESTIGATOR_METHODOLOGY_GUIDE : [];
  else if (classId === 'swashbuckler') guide = (typeof SWASHBUCKLER_STYLE_GUIDE !== 'undefined' && Array.isArray(SWASHBUCKLER_STYLE_GUIDE)) ? SWASHBUCKLER_STYLE_GUIDE : [];
  else if (classId === 'alchemist') guide = (typeof ALCHEMIST_RESEARCH_FIELD_GUIDE !== 'undefined' && Array.isArray(ALCHEMIST_RESEARCH_FIELD_GUIDE)) ? ALCHEMIST_RESEARCH_FIELD_GUIDE : [];
  // 파이터·몽크 = 서브클래스 없는 클래스 → 「클래스 핵심 특징」 안내(드롭다운 없이 아래 else 분기가 박스로 렌더).
  else if (classId === 'fighter') guide = (typeof FIGHTER_GUIDE !== 'undefined' && Array.isArray(FIGHTER_GUIDE)) ? FIGHTER_GUIDE : [];
  else if (classId === 'monk') guide = (typeof MONK_GUIDE !== 'undefined' && Array.isArray(MONK_GUIDE)) ? MONK_GUIDE : [];
  if (!guide.length) return '';
  // 항목 = 좌측 액센트 바 + 용어 강조 + 간격 → "다닥다닥" 방지, 정의 목록처럼 스캔 가능하게(가독성).
  const items = guide.map(g => `<div style="margin:0 0 7px;padding-left:9px;border-left:2px solid var(--border2);line-height:1.6;"><strong style="color:var(--text);">${g.term}</strong> ${g.def}</div>`).join('');
  return `<div style="margin-bottom:9px;font-size:11px;color:var(--text2);">${items}</div>`;
}

function _onSubclassChange(id) {
  _modalChoices.subclass = id;
  // 혈통 변경 시: 새 혈통에 유효하지 않은 표본 선택 초기화
  const _blNew = (typeof BLOODLINE_DB !== 'undefined') ? BLOODLINE_DB[id] : null;
  if (_modalChoices.bloodlineExemplar && !(_blNew && (_blNew.exemplars || []).some(e => e.name_en === _modalChoices.bloodlineExemplar))) {
    _modalChoices.bloodlineExemplar = '';
  }
  _renderSubclassInfo(id);
  // 챔피언: 원인(서브클래스)이 성별화를 제약 → 신격∩원인 성별화 카드 갱신.
  const _cs = document.getElementById('cls-champ-sanct');
  if (_cs) { _champSetSanct(_modalChoices.sanctification || ''); _cs.innerHTML = _champSanctHtml(); }
  _refreshClassFeaturesPreview();
  _validateInitialChoices();
}

function _buildTrainableSkillRow(index, excludeNames) {
  const allSkills = typeof SKILLS !== 'undefined' ? SKILLS.filter(s => !s.isLore) : [];
  const exclude = new Set((excludeNames || []).map(n => skillNameToId(n)).filter(Boolean));
  // 이미 선택된 기술도 제외
  (_modalChoices.trainableSkills || []).forEach((v, i) => { if (v && i !== index) exclude.add(v); });
  const options = allSkills.filter(s => !exclude.has(s.id)).map(s => ({value: s.id, label: `${s.name} (${s.en})`}));
  const curVal = (_modalChoices.trainableSkills || [])[index] || '';
  return `<div class="trainable-skill-row" data-index="${index}" style="display:flex;gap:4px;align-items:center;margin-bottom:4px;">
    <select onchange="_onTrainableSkillChange(${index}, this.value)" style="${_selStyle}flex:1;">
      <option value="">— 선택 —</option>
      ${options.map(o => `<option value="${o.value}"${o.value === curVal ? ' selected' : ''}>${o.label}</option>`).join('')}
    </select>
    ${index >= (_modalChoices.trainableBase || 0) ? `<button onclick="_removeTrainableSkill(${index})" style="padding:2px 6px;background:none;border:1px solid var(--red);border-radius:4px;color:var(--red);cursor:pointer;font-size:11px;">✕</button>` : ''}
  </div>`;
}

function _onTrainableSkillChange(index, value) {
  if (!_modalChoices.trainableSkills) _modalChoices.trainableSkills = [];
  _modalChoices.trainableSkills[index] = value || '';
  // 다른 드롭다운 옵션 갱신 (이미 선택된 기술 제외)
  _rebuildTrainableSkillDropdowns();
  _validateInitialChoices();
}

function _addTrainableSkill() {
  if (!_modalChoices.trainableSkills) _modalChoices.trainableSkills = [];
  _modalChoices.trainableSkills.push('');
  _rebuildTrainableSkillDropdowns();
  _validateInitialChoices();
}

function _removeTrainableSkill(index) {
  if (!_modalChoices.trainableSkills) return;
  _modalChoices.trainableSkills.splice(index, 1);
  _rebuildTrainableSkillDropdowns();
  _validateInitialChoices();
}

function _rebuildTrainableSkillDropdowns() {
  const container = document.getElementById('class-trainable-skills');
  if (!container) return;
  const excludeNames = _modalChoices.fixedSkills || [];
  let html = '';
  (_modalChoices.trainableSkills || []).forEach((v, i) => {
    html += _buildTrainableSkillRow(i, excludeNames);
  });
  container.innerHTML = html;
}

// ── 배경 모달: 선택 박스 제거(v0.296) ──
//   「배경 혜택」 박스(능력치/기술/지식/재주 표시)는 본문(desc)에 이미 서술되고, 부여 결과는 성장 빌더/시트가
//   충실히 표시하므로 모달에선 제거. 확정 커밋을 위해 _modalChoices만 세팅(저장된 선택값 보존)하고 UI는 미반환.
//   ⚠ 실측: skill_choice(택1 기술)를 가진 배경 0종 → 기술 선택 손실 없음. choice_lore(원하는 지식) 명명은
//   시트 「지식」 모달(v0.286 커스텀 지식)에서 관리.
function _buildBackgroundChoicesUI(bg) {
  const _savedBgChoice = (state.selectedBackground?.id === bg.id) ? (state.initialChoices?.background?.choiceSkill || null) : null;
  const _savedBgLore = (state.selectedBackground?.id === bg.id) ? (state.initialChoices?.background?.choiceLore || '') : '';
  _modalChoices = { type: 'background', skills: {}, choiceSkill: _savedBgChoice, loreName: '', choiceLore: _savedBgLore, hasChoiceSkill: false };
  return '';   // 선택 UI 없음 — 상세 패널은 본문(desc) + 확정 버튼만
}

// ── 혈통 모달: 언어 선택 UI 제거(v0.293) ──
//   언어(고정+추가)는 시트 본문 「언어」 섹션(renderLanguages/addLanguage)에서 관리한다.
//   여기선 확정 커밋을 위해 _modalChoices만 세팅(고정 언어 + 기존 저장 보너스 보존)하고 UI는 렌더하지 않음.
//   언어 요약은 상단 스탯블록 _ancestryStatBlockHtml이 읽기전용으로 표시.
function _buildAncestryChoicesUI(anc) {
  const fixedLangs = anc.languages || ['common'];
  let savedBonus = [];
  if (state.selectedAncestry?.id === anc.id && state.languages?.length) {
    const fixedSet = new Set(fixedLangs);
    savedBonus = state.languages.filter(l => !fixedSet.has(l));   // 고정 제외 = 이전에 시트에서 추가한 언어
  }
  _modalChoices = { type: 'ancestry', fixedLangs, bonusBase: anc.bonusLangs ?? 0, bonusLangs: savedBonus };
  return '';   // 선택 UI 없음 — 상세 패널은 스탯블록 + 확정 버튼만
}

// ── 혈통 구조화 스탯블록 (생명점/크기/이동/능력치 보너스·결함/언어/특수/출처) ──
//   룰북 스탯블록 형식. 데이터는 혈통 네이티브 필드에서 조립(하드코딩 없음).
function _pubTitleKo(t) {
  if (!t) return '';
  const M = {
    'Pathfinder Player Core': '플레이어 코어',
    'Pathfinder Player Core 2': '플레이어 코어 2',
    'Pathfinder GM Core': '게임마스터 코어',
    'Pathfinder Monster Core': '몬스터 코어',
    'Pathfinder Monster Core 2': '몬스터 코어 2',
    'Pathfinder NPC Core': 'NPC 코어',
  };
  return M[t] || String(t).replace(/^Pathfinder\s+/, '');
}
function _ancStatSection(label, valueHtml) {
  return `<div style="margin-bottom:9px;">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.04em;color:var(--accent);margin-bottom:2px;">${label}</div>
    <div style="font-size:12px;color:var(--text);line-height:1.6;">${valueHtml}</div>
  </div>`;
}
function _ancestryStatBlockHtml(anc) {
  if (!anc) return '';
  const A = (typeof ATTR_KO !== 'undefined') ? ATTR_KO : {};
  // 능력치 보너스 = 고정 + 자유 + 택1풀 / 결함 = 고정
  const boostParts = [
    ...(anc.boosts || []).map(k => A[k] || k),
    ...Array(anc.free_boosts || 0).fill('자유'),
    ...(anc.boost_choices || []).filter(g => g && g.length).map(g => '택1(' + g.map(k => A[k] || k).join('/') + ')'),
  ];
  const flawParts = (anc.flaws || []).map(k => A[k] || k);
  // 언어 = 고정 언어 + 추가 언어 규칙
  const langKo = (typeof getLanguageKo === 'function');
  const fixed = (anc.languages || []).map(l => langKo ? getLanguageKo(l) : l);
  const base = anc.bonusLangs || 0;
  let langText = fixed.join(', ');
  langText += base > 0
    ? `. 여기에 더해 기본 추가 언어 ${base}개, 그리고 지능 수정치가 양수라면 그만큼 언어를 더 선택합니다.`
    : `. 지능 수정치가 양수라면 그만큼 추가 언어를 선택할 수 있습니다.`;
  // 특수 = 시야(정본 설명) + 무료 획득 무기
  const specials = [];
  const vdef = (typeof VISION_DEFS !== 'undefined') ? VISION_DEFS.find(v => v.id === anc.vision) : null;
  if (vdef && vdef.id !== 'none') specials.push(`<strong>${vdef.name_ko}</strong> ${vdef.desc}`);
  if (anc.grantWeapon) {
    const w = (typeof getWeapon === 'function') ? getWeapon(anc.grantWeapon) : null;
    if (w) specials.push(`<strong>무료 획득</strong> ${w.name_ko}`);
  }
  const srcKo = _pubTitleKo(anc._doc && anc._doc.system && anc._doc.system.publication && anc._doc.system.publication.title);

  // 콜아웃(박스) 없이 평문 섹션 나열(룰북 스탯블록 형식).
  let out = `<div style="margin-bottom:8px;">`;
  out += _ancStatSection('생명점 Hit Points', String(anc.hp || 0));
  out += _ancStatSection('크기 Size', anc.size || '중형');
  out += _ancStatSection('이동 속도 Speed', `${anc.speed || 25}피트`);
  out += _ancStatSection('능력치 보너스와 결함 Ability Boosts &amp; Flaws',
    `<strong>보너스</strong> ${boostParts.length ? boostParts.join(', ') : '없음'}`
    + (flawParts.length ? `<br><strong>결함</strong> ${flawParts.join(', ')}` : ''));
  out += _ancStatSection('언어 Languages', langText);
  if (specials.length) out += _ancStatSection('특수 Special', specials.join('<br>'));
  if (srcKo) out += `<div style="font-size:11px;color:var(--text2);font-style:italic;margin-top:4px;">출처: ${srcKo}</div>`;
  out += `</div>`;
  return out;
}

// ── 클래스 구조화 스탯블록 (핵심능력치/생명점/지각/내성/기술/공격/방어/클래스DC/주문) ──
//   룰북 클래스 스탯블록 형식. 데이터는 레거시 필드(hp/key_attrs/saves/perc/skills) + 진행표 레벨1 숙련
//   (PF2eClass.classProfTable — 무기/갑옷/클래스DC/주문)에서 조립(하드코딩 없음).
const _PROF_RANK_KO = { 0: '미숙련', 2: '숙련', 4: '전문가', 6: '달인', 8: '전설' };
const _TRADITION_KO = { arcane: '비전', divine: '신성', occult: '신비', primal: '원시' };
function _classStatBlockHtml(cls) {
  if (!cls) return '';
  const A = (typeof ATTR_KO !== 'undefined') ? ATTR_KO : {};
  const rkKo = n => _PROF_RANK_KO[n] || '미숙련';
  // 레벨1 숙련 진행표 (무기/갑옷/클래스DC/주문). 값 = 0/2/4/6/8.
  const prof = (typeof PF2eClass !== 'undefined' && PF2eClass.classProfTable) ? PF2eClass.classProfTable(cls.id) : null;
  const L1 = stat => (prof && prof[stat] && prof[stat][1]) || 0;

  // 핵심 능력치
  const keyKo = (cls.key_attrs || []).map(k => A[k] || k).join(' 또는 ') || '—';
  // 지각·내성 (레거시가 이미 한글 라벨. 없으면 진행표에서 파생)
  const perc = cls.perc || rkKo(L1('perc'));
  const sv = cls.saves || {};
  const fort = sv.fort || rkKo(L1('fort'));
  const ref = sv.ref || rkKo(L1('ref'));
  const will = sv.will || rkKo(L1('will'));
  // 공격(무기) — 훈련 이상만
  const WPN = { 'weapon-unarmed': '비무장 공격', 'weapon-simple': '단순 무기', 'weapon-martial': '군용 무기', 'weapon-advanced': '고급 무기' };
  const atk = [];
  ['weapon-unarmed', 'weapon-simple', 'weapon-martial', 'weapon-advanced'].forEach(k => { const n = L1(k); if (n > 0) atk.push(`${WPN[k]} ${rkKo(n)}`); });
  // 방어(갑옷) — 훈련 이상만
  const ARM = { 'armor-unarmored': '비무장 방어', 'armor-light': '경갑', 'armor-medium': '평갑', 'armor-heavy': '중갑' };
  const def = [];
  ['armor-unarmored', 'armor-light', 'armor-medium', 'armor-heavy'].forEach(k => { const n = L1(k); if (n > 0) def.push(`${ARM[k]} ${rkKo(n)}`); });
  // 기술 = (신격/서브클래스가 정하는 1기술) + 고정 + 택1 + (추가 N + 지능)
  const skById = {}; if (typeof SKILLS !== 'undefined') SKILLS.forEach(s => { skById[s.id] = s.name; });
  const skillParts = [];
  if (cls.deity_skill) skillParts.push('신격이 정하는 기술 1개');
  else if (typeof SUBCLASS_DB !== 'undefined') {
    // 서브클래스가 기술을 정하는 클래스(마녀 후원자·소서러 혈통·오라클 신비 등) — granted_skills 존재로 판별.
    const subs = SUBCLASS_DB.filter(s => s.class_id === cls.id);
    if (subs.some(s => (s.granted_skills || []).length)) {
      const lbl = (typeof _classSubclassLabel === 'function') ? (_classSubclassLabel(cls) || '서브클래스') : '서브클래스';
      skillParts.push(`${lbl}가 정하는 기술 1개`);
    }
  }
  (cls.fixed_skills || []).forEach(id => skillParts.push(skById[id] || id));
  (cls.choice_skill_groups || []).forEach(grp => { if (grp && grp.length) skillParts.push('택1(' + grp.map(id => skById[id] || id).join('/') + ')'); });
  const addl = cls.free_skill_count || 0;
  let skillText = skillParts.length ? `${skillParts.join(', ')}에 숙련. ` : '';
  skillText += `추가로 ${addl} + 지능 수정치개의 기술에 숙련.`;

  let out = `<div style="margin-bottom:8px;">`;
  out += _ancStatSection('핵심 능력치 Key Ability', keyKo);
  out += _ancStatSection('생명점 Hit Points', `${cls.hp || 8} + 건강 수정치`);
  out += _ancStatSection('지각 Perception', perc);
  out += _ancStatSection('내성 Saving Throws', `강인 ${fort} · 반사 ${ref} · 의지 ${will}`);
  out += _ancStatSection('기술 Skills', skillText);
  if (atk.length) out += _ancStatSection('공격 Attacks', atk.join(' · '));
  if (def.length) out += _ancStatSection('방어 Defenses', def.join(' · '));
  out += _ancStatSection('클래스 DC Class DC', rkKo(L1('classdc')));
  // 주문 — 시전 클래스만(주문 공격/DC 숙련 존재 시)
  const spatk = L1('spatk');
  if (spatk > 0) {
    const trad = cls.tradition ? (_TRADITION_KO[cls.tradition] || '') : '';   // 알려진 4전통만(witch 'any' 등은 생략)
    out += _ancStatSection('주문 Spells', `주문 공격 수정치 · 주문 DC ${rkKo(spatk)}` + (trad ? ` (${trad} 전통)` : ''));
  }
  // 출처 = store publication.title(모든 클래스 보유) → 한글(_pubTitleKo). 종족과 동일 패턴.
  const srcKo = _pubTitleKo(cls._doc && cls._doc.system && cls._doc.system.publication && cls._doc.system.publication.title);
  if (srcKo) out += `<div style="font-size:11px;color:var(--text2);font-style:italic;margin-top:4px;">출처: ${srcKo}</div>`;
  out += `</div>`;
  return out;
}

function _buildBonusLangRow(index, excludeLangs) {
  const allLangs = typeof LANGUAGES !== 'undefined' ? LANGUAGES : [];
  const exclude = new Set(excludeLangs || []);  // id 배열
  (_modalChoices.bonusLangs || []).forEach((v, i) => { if (v && i !== index) exclude.add(v); });
  const options = allLangs.filter(l => !exclude.has(l.id)).map(l => ({value: l.id, label: l.name_ko}));
  const curVal = (_modalChoices.bonusLangs || [])[index] || '';
  return `<div style="display:flex;gap:4px;align-items:center;margin-bottom:4px;">
    <select onchange="_onBonusLangChange(${index}, this.value)" style="${_selStyle}flex:1;">
      <option value="">— 선택 —</option>
      ${options.map(o => `<option value="${o.value}"${o.value === curVal ? ' selected' : ''}>${o.label}</option>`).join('')}
    </select>
    ${index >= (_modalChoices.bonusBase || 0) ? `<button onclick="_removeBonusLang(${index})" style="padding:2px 6px;background:none;border:1px solid var(--red);border-radius:4px;color:var(--red);cursor:pointer;font-size:11px;">✕</button>` : ''}
  </div>`;
}

function _onBonusLangChange(index, value) {
  if (!_modalChoices.bonusLangs) _modalChoices.bonusLangs = [];
  _modalChoices.bonusLangs[index] = value || '';
  _rebuildBonusLangDropdowns();
  _validateInitialChoices();
}

function _addBonusLang() {
  if (!_modalChoices.bonusLangs) _modalChoices.bonusLangs = [];
  _modalChoices.bonusLangs.push('');
  _rebuildBonusLangDropdowns();
  _validateInitialChoices();
}

function _removeBonusLang(index) {
  if (!_modalChoices.bonusLangs) return;
  _modalChoices.bonusLangs.splice(index, 1);
  _rebuildBonusLangDropdowns();
  _validateInitialChoices();
}

function _rebuildBonusLangDropdowns() {
  const container = document.getElementById('anc-bonus-langs');
  if (!container) return;
  let html = '';
  (_modalChoices.bonusLangs || []).forEach((v, i) => {
    html += _buildBonusLangRow(i, _modalChoices.fixedLangs || []);
  });
  container.innerHTML = html;
}

// ── DOM 삽입 후 이전 선택값의 정보 패널 복원 ──
function _restoreInitialChoicesUI() {
  // 신격 정보 패널 트리거 — 챔피언(인라인 신격+원인 성별화)과 클레릭을 구분.
  if (_modalChoices.deity) {
    if (document.getElementById('cls-champ-sanct')) {
      // 챔피언: 빌드 시 이미 인라인 렌더됨 — 성별화(신격∩원인)·헌신 주문 갱신(멱등).
      _onChampionDeityChange(_modalChoices.deity);
    } else {
      // 클레릭: _onClericDeityChange가 sanctification을 리셋하므로 미리 보존
      const savedSanct = _modalChoices.sanctification || '';
      _onClericDeityChange(_modalChoices.deity);
      if (savedSanct) {
        _modalChoices.sanctification = savedSanct;
        const sanctEl = document.getElementById('cls-sanct');
        if (sanctEl) sanctEl.value = savedSanct;
      }
    }
  }
  if (_modalChoices.divineFont) {
    _onClericFontChange(_modalChoices.divineFont);
  }
  // 범용 서브클래스 정보 패널 트리거
  if (_modalChoices.subclass) {
    _onSubclassChange(_modalChoices.subclass);
  }
  _validateInitialChoices();
}

// ── 공통: 유효성 검증 + 확인 버튼 활성화 ──
function _onInitialChoiceChange() { _validateInitialChoices(); }

function _validateInitialChoices() {
  // ⚠ 확정 버튼은 뷰(데스크톱 상세패널 / 모바일 아코디언)마다 렌더돼 같은 id가 여럿 존재할 수 있음.
  //   getElementById는 첫 매치만 잡아 안 보이는 버튼만 갱신 → 실제 보이는 버튼이 disabled로 남음(모바일 스틱 버그).
  //   → 모든 [id="modal-confirm-choice"]를 갱신한다.
  const btns = document.querySelectorAll('[id="modal-confirm-choice"]');
  if (!btns.length) return;
  let valid = true;

  if (_modalChoices.type === 'class') {
    // 클래스 확정 = 클래스만 고르면 됨(v0.283). 기술·서브클래스·신격·성별화·신성원천·헌신 등 모든 선택은
    //   성장 빌더에서 하므로 여기선 필수 조건 없음. (모달 선택 UI 제거 → 조건 유지 시 확정 버튼이 영구 disabled됨)
  } else if (_modalChoices.type === 'background') {
    if (_modalChoices.hasChoiceSkill && !_modalChoices.choiceSkill) valid = false;
  } else if (_modalChoices.type === 'ancestry') {
    // 혈통은 언어 선택 UI를 제거(언어는 시트 본문에서 관리) → 필수 선택 없음, 항상 확정 가능.
  }

  btns.forEach(btn => {
    if (valid) {
      btn.disabled = false;
      btn.style.background = 'var(--accent)';
      btn.style.color = '#fff';
      btn.style.cursor = 'pointer';
      btn.style.border = 'none';
      btn.textContent = '선택 확정';
    } else {
      btn.disabled = true;
      btn.style.background = 'var(--bg4)';
      btn.style.color = 'var(--text2)';
      btn.style.cursor = 'not-allowed';
      btn.style.border = '1px solid var(--border)';
      btn.textContent = '모든 항목을 선택하세요';
    }
  });
}

//  CASCADE RESET FUNCTIONS
// ═══════════════════════════════════════════════

function resetFromClass() {
  // Reset initialChoices for class
  if (state.initialChoices) delete state.initialChoices.class;
  // Reset all level selections
  state.growth = {};
  // Reset all feats
  state.feats = {special:[], ancestry:[], class:[], general:[], skill:[], archetype:[], other:[]};
  // Reset boosts (class + all level boosts)
  state.boosts.cls = null;
  for (let lv = 1; lv <= 20; lv++) {
    const key = `lv${lv}`;
    if (state.boosts[key]) state.boosts[key] = [];
  }
  // Reset subclass
  state.selectedSubclass = null;
  state.bloodlineExemplar = null;   // 소서러 혈통 표본 선택 초기화
  state.classFeatureChoices = {};   // 클래스 특성 인라인 선택 초기화
  state.classSkillChoices = [];     // 택1 클래스 스킬(파이터 곡예/운동 등) 초기화
  const subBtn = document.getElementById('btn-subclass');
  if (subBtn) { subBtn.textContent = '서브클래스...'; subBtn.classList.remove('filled'); subBtn.style.display = 'none'; }
  // Reset weapon proficiencies to defaults
  ['simple','martial','advanced','unarmed'].forEach(c => {
    const el = document.getElementById('prof-weapon-'+c);
    if (el) el.value = '0';
  });
  initWeaponProfBadges();
  // Reset armor proficiencies to defaults
  ['light','medium','heavy','unarmored'].forEach(c => {
    const el = document.getElementById('prof-armor-'+c);
    if (el) el.value = '0';
  });
  initArmorProfBadges();
  // Reset save proficiencies
  ['prof-fort','prof-ref','prof-will'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '0';
  });
  const percEl = document.getElementById('prof-perc');
  if (percEl) percEl.value = '0';
  const cdcEl = document.getElementById('prof-classdc');
  if (cdcEl) cdcEl.value = '0';
  const spEl = document.getElementById('prof-spatk');
  if (spEl) spEl.value = '0';
  // Reset skill proficiencies (set all to 0)
  if (typeof SKILLS !== 'undefined') {
    SKILLS.forEach(sk => {
      const el = document.getElementById('sk-prof-' + sk.id);
      if (el) el.value = '0';
    });
  }
  // Reset trainable skill slots
  state.trainableSkillSlots = 0;
  // Reset spells, slots, signature, familiar/prepared
  state.spells = {cantrip:[], known:[], focus:[], innate:[]};
  state.spellSlots = {};
  state.spellSlotsUsed = {};
  state.cantripSlots = 5;
  state.signatureSpells = {};
  state.familiarSpells = null;
  state.preparedSpells = null;
  // Reset spell tradition/type
  const tradEl = document.getElementById('spell-tradition');
  if (tradEl) tradEl.value = '';
  const typeEl = document.getElementById('spell-type');
  if (typeEl) typeEl.value = '';
  renderSpells();
  recalcAll();
  renderFeats();
  renderGrowthPlan();
}

function resetFromAncestry() {
  // Reset initialChoices for ancestry
  if (state.initialChoices) delete state.initialChoices.ancestry;
  // Reset heritage
  state.selectedHeritage = null;
  const herBtn = document.getElementById('btn-heritage');
  if (herBtn) { herBtn.textContent = '유산...'; herBtn.classList.remove('filled'); }
  // Reset ancestry boosts
  state.boosts.ancFixed = [];
  state.boosts.ancFlaw = [];
  state.boosts.ancFree = [];
  // Reset ancestry feats
  state.feats.ancestry = [];
  // Clear ancestry feats from growth
  for (const lv in state.growth) {
    if (state.growth[lv] && state.growth[lv].ancestryFeat) {
      delete state.growth[lv].ancestryFeat;
    }
  }
  // Reset vision/size/speed
  state.vision = 'none';
  state.size = '중형';
  const speedEl = document.getElementById('speed');
  if (speedEl) speedEl.value = 25;
  // 유산 부여 선천적 주문 + 임시 재주 제거 (공용 정본)
  _cleanHeritageInnateSpells();
  if (state.feats.other) state.feats.other = state.feats.other.filter(f => !f._heritageCantrip);
  // Clear languages/traits textarea
  const langEl = document.getElementById('f-languages');
  if (langEl) langEl.value = '';
  recalcAll();
  renderFeats();
  renderGrowthPlan();
}

function resetFromBackground() {
  // Reset initialChoices for background
  if (state.initialChoices) delete state.initialChoices.background;
  // Reset background boosts
  state.boosts.bg = [];
  state.boosts.bgFixed = [];
  state.boosts.bgFree = [];
  // Growth plan 배경 재주 정리
  if (state.growth[1]) delete state.growth[1].bgSkillFeat;
  // 기존 저장 데이터 호환: _fromBackground 없는 배경 재주 제거
  if (state.selectedBackground?.feat) {
    const fn = state.selectedBackground.feat.trim();
    const idx = state.feats.skill.findIndex(f => f.name === fn && f.level === 1 && !f._fromBackground);
    if (idx >= 0) state.feats.skill.splice(idx, 1);
  }
  // 노트 정리
  const notesEl = document.getElementById('f-notes');
  if (notesEl && notesEl.value.startsWith('[배경:')) notesEl.value = '';
  // 기술/지식/재주는 rebuildCoreEffects()가 null 감지 시 자동 정리
  recalcAll();
  renderFeats();
  renderGrowthPlan();
}

function resetFromSubclass() {
  state.selectedSubclass = null;
  const subBtn = document.getElementById('btn-subclass');
  if (subBtn) { subBtn.textContent = '서브클래스...'; subBtn.classList.remove('filled'); }
  applyClassFeatures(); // 내부에서 recalcAll() 호출됨
  renderGrowthPlan();
  save();
}

function clearCoreSelection(type) {
  if (type === 'class') {
    if (state.selectedClass && !confirm('클래스를 변경하면 모든 빌드 선택이 초기화됩니다. 계속하시겠습니까?')) return;
    state.selectedClass = null;
    resetFromClass();
    const btn = document.getElementById('btn-class');
    if (btn) { btn.textContent = '클래스 선택...'; btn.classList.remove('filled'); }
    // 파생 스탯·재주 탭 갱신 — 안 하면 클래스 특성/숙련도 잔상이 남음(예: 메이거스 해제 후에도 특성 잔류)
    recalcAll();
    renderFeats();
    renderGrowthPlan();
    forceSaveNow();   // 코어 삭제 = 의도적 데이터 축소 → 파괴적 저장 가드 우회(즉시 저장), 안 그러면 리로드 시 옛 선택 복귀
  } else if (type === 'ancestry') {
    if (state.selectedAncestry && !confirm('혈통을 변경하면 혈통 관련 선택이 초기화됩니다. 계속하시겠습니까?')) return;
    state.selectedAncestry = null;
    resetFromAncestry();
    const btn = document.getElementById('btn-ancestry');
    if (btn) { btn.textContent = '혈통 선택...'; btn.classList.remove('filled'); }
    recalcAll();
    renderFeats();
    renderGrowthPlan();
    forceSaveNow();   // 코어 삭제 = 의도적 데이터 축소 → 파괴적 저장 가드 우회(즉시 저장), 안 그러면 리로드 시 옛 선택 복귀
  } else if (type === 'background') {
    if (state.selectedBackground && !confirm('배경을 변경하면 배경 관련 선택이 초기화됩니다. 계속하시겠습니까?')) return;
    state.selectedBackground = null;
    resetFromBackground();
    const btn = document.getElementById('btn-background');
    if (btn) { btn.textContent = '배경 선택...'; btn.classList.remove('filled'); }
    recalcAll();
    renderFeats();
    renderGrowthPlan();
    forceSaveNow();   // 코어 삭제 = 의도적 데이터 축소 → 파괴적 저장 가드 우회(즉시 저장), 안 그러면 리로드 시 옛 선택 복귀
  } else if (type === 'heritage') {
    state.selectedHeritage = null;
    // 유산 캔트립 임시 재주 제거 (인터랙티브 모달 관련)
    if (state.feats.other) state.feats.other = state.feats.other.filter(f => !f._heritageCantrip);
    // 나머지(시야/주문/무기/기술/재주/HP)는 rebuildCoreEffects()가 null 감지 시 자동 정리
    const btn = document.getElementById('btn-heritage');
    if (btn) { btn.textContent = '유산...'; btn.classList.remove('filled'); }
    recalcAll();
    renderFeats();
    renderGrowthPlan();
    forceSaveNow();   // 코어 삭제 = 의도적 데이터 축소 → 파괴적 저장 가드 우회(즉시 저장), 안 그러면 리로드 시 옛 선택 복귀
  } else if (type === 'subclass') {
    resetFromSubclass();
  }
}

function confirmModal() {
  if (modalType === 'skill-multi') { closeModal(); return; }
  if (modalType === 'memorize') {
    // 주문 기억 완료 — 슬롯도 복원
    state.spellSlotsUsed = {};
    renderSpells();
    save();
    closeModal();
    return;
  }
  if (modalType === 'learn-spells') { closeModal(); return; }
  if (!modalSelected) { closeModal(); return; }
  if (modalType==='class') {
    // Cascade reset if changing class
    if (state.selectedClass && state.selectedClass.id !== modalSelected.id) {
      if (!confirm('클래스를 변경하면 모든 빌드 선택이 초기화됩니다. 계속하시겠습니까?')) { closeModal(); return; }
      resetFromClass();
    }
    state.selectedClass = modalSelected;
    const btnC = document.getElementById('btn-class');
    if (btnC) { btnC.textContent = `${modalSelected.name} (${modalSelected.en})`; btnC.classList.add('filled'); }
    applyClassDefaults(modalSelected);
    // v0.283: 기술 숙련·서브클래스·신격·성별화·신성원천·헌신 등 모든 선택은 성장 빌더가 소유.
    //   → 클래스 확정은 클래스만 세팅하고, 이 값들은 모달에서 커밋하지 않는다(빈 모달값으로 빌더 선택을 덮어쓰던 회귀 방지).
    //   trainableSkillSlots는 위 applyClassDefaults(free_skill_count)가 세팅, skillTraining/selectedSubclass/deity 등은 빌더 필드가 소유.
    //   클래스 변경 시엔 위 resetFromClass가 초기화 → 사용자가 빌더에서 새로 선택.
    // 소서러 혈통 표본/원소/지니 유형 선택 반영(드라코닉=전통+2번째 기술, recalcAll·_subclassTradition이 소비)
    state.bloodlineExemplar = _modalChoices.bloodlineExemplar || null;
    // 클래스 특성 선택(자연의 목소리 등) 반영 → applyClassFeatures가 auto 부여 특성 choice로 주입
    state.classFeatureChoices = Object.assign({}, _modalChoices.classFeatureChoices || {});
    // ── 선택값 영속 저장 ──
    if (!state.initialChoices) state.initialChoices = {};
    state.initialChoices.class = {
      trainableSkills: (_modalChoices.trainableSkills || []).filter(v => v),
      chosenFixedSkills: (_modalChoices.chosenFixedSkills || []).slice(),
      bloodlineExemplar: _modalChoices.bloodlineExemplar || '',
      classFeatureChoices: Object.assign({}, _modalChoices.classFeatureChoices || {}),
    };
    applyClassFeatures();
  } else if (modalType==='ancestry') {
    // Cascade reset if changing ancestry
    if (state.selectedAncestry && state.selectedAncestry.id !== modalSelected.id) {
      if (!confirm('혈통을 변경하면 혈통 관련 선택이 초기화됩니다. 계속하시겠습니까?')) { closeModal(); return; }
      resetFromAncestry();
    }
    state.selectedAncestry = modalSelected;
    const btnA = document.getElementById('btn-ancestry');
    if (btnA) { btnA.textContent = `${modalSelected.name} (${modalSelected.en})`; btnA.classList.add('filled'); }
    applyAncestryDefaults(modalSelected);
    // 모달 내 언어 선택 반영
    if (_modalChoices.type === 'ancestry') {
      const allLangs = [...(_modalChoices.fixedLangs || []), ...(_modalChoices.bonusLangs || []).filter(v => v)];
      if (!state.languages) state.languages = [];
      state.languages = allLangs;
      const langEl = document.getElementById('f-languages');
      if (langEl) {
        const traits = modalSelected.traits ? `특성: ${modalSelected.traits.join(', ')}` : '';
        const size = `크기: ${modalSelected.size || '중형'}`;
        const vision = `감각: ${VISION_KO[modalSelected.vision] || modalSelected.vision || '없음'}`;
        const langLine = `언어: ${allLangs.join(', ')}`;
        const extras = _summarizeAncestryExtras(modalSelected);
        langEl.value = [traits, size, vision, langLine, extras].filter(Boolean).join('\n');
      }
    }
    // ── 선택값 영속 저장 ──
    if (!state.initialChoices) state.initialChoices = {};
    state.initialChoices.ancestry = {
      bonusLangs: (_modalChoices.bonusLangs || []).filter(v => v),
    };
  } else if (modalType==='background') {
    // Cascade reset if changing background
    if (state.selectedBackground && state.selectedBackground.id !== modalSelected.id) {
      if (!confirm('배경을 변경하면 배경 관련 선택이 초기화됩니다. 계속하시겠습니까?')) { closeModal(); return; }
      resetFromBackground();
    }
    state.selectedBackground = modalSelected;
    const btnB = document.getElementById('btn-background');
    if (btnB) { btnB.textContent = `${modalSelected.name} (${modalSelected.en})`; btnB.classList.add('filled'); }
    // 모달 내 선택 기술 반영 (선택형 기술을 bg 객체에 임시 주입)
    if (_modalChoices.type === 'background' && _modalChoices.choiceSkill) {
      // 원래 skills 문자열에서 선택형 부분을 선택된 기술로 교체
      const chosenId = _modalChoices.choiceSkill;
      const sk = SKILLS.find(s => s.id === chosenId);
      const chosenName = sk ? sk.name : chosenId;
      const bgCopy = Object.assign({}, modalSelected);
      bgCopy.skills = (bgCopy.skills || '').replace(/[^,]+(?:또는|\/)[^,]+(?:\s*중 선택)?/, chosenName);
      applyBackgroundInfo(bgCopy);
    } else {
      applyBackgroundInfo(modalSelected);
    }
    // ── 선택값 영속 저장 ──
    if (!state.initialChoices) state.initialChoices = {};
    state.initialChoices.background = {
      choiceSkill: _modalChoices.choiceSkill || null,
      choiceLore: (_modalChoices.choiceLore || '').trim() || null,
    };
  } else if (modalType==='feat') {
    const type = modalContext || 'other';
    const featName = modalSelected.name_ko + (modalSelected.name_en?` (${modalSelected.name_en})`:'');
    const featLevel = modalSelected.feat_level||1;
    // If triggered from growth plan, store in growth state
    if (growthPendingLevel !== null && growthPendingKey !== null) {
      const gLv = growthPendingLevel;
      const gKey = growthPendingKey;
      const gType = growthPendingFeatType;
      if (!state.growth[gLv]) state.growth[gLv] = {};
      // Clear old feat if replacing
      const oldName = state.growth[gLv][gKey];
      if (oldName) {
        const arr = state.feats[gType];
        if (arr) { const _os = featSlug(oldName); const idx = arr.findIndex(f => featSlug(f) === _os && f.level === gLv); if (idx >= 0) arr.splice(idx, 1); }
        // 선천 주문 제거 (slug 기준)
        if (state.spells?.innate) state.spells.innate = state.spells.innate.filter(s => featSlug(s._sourceFeat) !== featSlug(oldName));
        // 연쇄 제거
        if (typeof cascadeRemoveFeats === 'function') cascadeRemoveFeats();
      }
      state.growth[gLv][gKey] = featName;
      const _fdG = getFeat(featName) || getFeat(featName.split(' (')[0].trim());
      const _newFeatG = {id: _fdG?.id || null, name: featName, level: gLv};
      _applyModalFeatChoice(_newFeatG); // 모달 상세에서 입력한 인라인 choice(지식 등) 반영
      state.feats[type].push(_newFeatG);
      growthPendingLevel = null;
      growthPendingKey = null;
      growthPendingFeatType = null;
      // 선택이 필요한 재주면 선택 모달 열기
      if (typeof checkFeatChoice === 'function' && checkFeatChoice(featName, type, state.feats[type].length - 1)) {
        recalcAll();
        renderGrowthPlan();
        renderFeats();
        save();
        return; // 선택 모달이 열림 → closeModal은 선택 완료 후
      }
      renderGrowthPlan();
    } else {
      const _fdN = getFeat(featName) || getFeat(featName.split(' (')[0].trim());
      const _newFeatN = {id: _fdN?.id || null, name: featName, level: featLevel};
      _applyModalFeatChoice(_newFeatN); // 모달 상세에서 입력한 인라인 choice(지식 등) 반영
      state.feats[type].push(_newFeatN);
      // 선택이 필요한 재주면 선택 모달 열기
      if (typeof checkFeatChoice === 'function' && checkFeatChoice(featName, type, state.feats[type].length - 1)) {
        recalcAll();
        renderFeats();
        save();
        return;
      }
    }
    recalcAll();
    renderFeats();
  } else if (modalType==='spell') {
    const sp = modalSelected;
    // growth 사역마 주문 선택 (prepared caster)
    if (_growthFamiliarPending) {
      applyGrowthFamiliarSelection(sp);
      closeModal();
      return;
    }
    // growth 주문 선택 (spontaneous caster)
    if (_growthSpellPending) {
      applyGrowthSpellSelection(sp.name_ko);
      closeModal();
      return;
    }
    if (_spellSlotPending && _spellSlotPending.xcast) {
      const pending = _spellSlotPending; _spellSlotPending = null;
      xcastSet(pending.xcast, pending.rank, pending.slotIndex, sp);
      closeModal();
      return;
    }
    if (_spellSlotPending) {
      const pending = _spellSlotPending;
      _spellSlotPending = null;
      if (pending.type === 'cantrip') {
        // Insert at slot index (replace or insert)
        if (pending.slotIndex < state.spells.cantrip.length) {
          state.spells.cantrip[pending.slotIndex] = {name: sp.name_ko, rank:0};
        } else {
          // Pad with nulls if needed, then set
          while (state.spells.cantrip.length < pending.slotIndex) state.spells.cantrip.push(null);
          state.spells.cantrip[pending.slotIndex] = {name: sp.name_ko, rank:0};
        }
      } else {
        // Known spell slot
        const rank = pending.rank;
        const spellsAtRank = state.spells.known.filter(s => s.rank === rank);
        if (pending.slotIndex < spellsAtRank.length) {
          // Replace existing
          const globalIdx = state.spells.known.indexOf(spellsAtRank[pending.slotIndex]);
          state.spells.known[globalIdx] = {name: sp.name_ko, rank: rank};
        } else {
          state.spells.known.push({name: sp.name_ko, rank: rank});
        }
      }
    } else if (sp.is_cantrip) {
      state.spells.cantrip.push({name: sp.name_ko, rank:0});
    } else if (sp.is_focus) {
      state.spells.focus.push({name: sp.name_ko});
    } else {
      state.spells.known.push({name: sp.name_ko, rank: sp.rank||1});
    }
    renderSpells();
  } else if (modalType==='weapon') {
    const w = modalSelected;
    addWeapon({name: w.name_ko, dmg: w.damage||'', traits: (w.traits||[]).join(', '), _dbData: w, category: w.category, range: w.range});
  } else if (modalType==='subclass') {
    // Reset subclass-specific features if changing
    if (state.selectedSubclass && state.selectedSubclass.id !== modalSelected.id) {
      resetFromSubclass();
    }
    state.selectedSubclass = modalSelected;
    const btn = document.getElementById('btn-subclass');
    if (btn) { btn.textContent = `${modalSelected.subclass_type}: ${modalSelected.name_ko}`; btn.classList.add('filled'); }
    const _dbgSub = getSubclassAutoFeats(modalSelected);
    const _dbgSpell = getSubclassAutoSpells(modalSelected);
    applyClassFeatures();
    renderFeats();
    renderSpells();
    renderGrowthPlan();
  } else if (modalType==='muse_pick') {
    // 다양한 뮤즈 선택 — feat choice에 id 적용
    if (modalSelected && modalContext) {
      _applyFeatChoice(modalSelected.id);
    }
  } else if (modalType==='heritage') {
    state.selectedHeritage = modalSelected;
    const btn = document.getElementById('btn-heritage');
    if (btn) { btn.textContent = modalSelected.name_ko; btn.classList.add('filled'); }
    applyHeritageEffects(modalSelected);
    renderGrowthPlan();
  } else if (modalType==='armor') {
    const a = modalSelected;
    const nameEl = document.getElementById('armor-name');
    const acEl = document.getElementById('armor-ac');
    const dexEl = document.getElementById('armor-dex');
    if (nameEl) nameEl.value = a.name_ko;
    if (acEl) acEl.value = a.ac_bonus||0;
    if (dexEl) dexEl.value = a.dex_cap!==null && a.dex_cap!==undefined ? a.dex_cap : '-';
    state.armorPotency = 0;
    state.armorResilient = 0;
    state.armorStowed = false;
    renderArmorCard();
    recalcAC();
  } else if (modalType==='shield') {
    const s = modalSelected;
    document.getElementById('shield-name').value = s.name_ko;
    document.getElementById('shield-ac').value = s.ac_bonus||0;
    document.getElementById('shield-hard').value = s.hardness||0;
    document.getElementById('shield-hp').value = s.hp||0;
    const hpCur = document.getElementById('shield-hp-cur');
    if (hpCur) hpCur.value = s.hp||0;
    state.shieldStowed = false;
    renderShieldCard();
    updateShieldGauge();
  } else if (modalType==='equip-weapon') {
    const w = modalSelected;
    addEquip({name: w.name_ko, qty:1, bulk: typeof w.bulk==='number'?w.bulk:(w.bulk==='L'?0.1:0), _type:'weapon', _data:w});
  } else if (modalType==='equip-armor') {
    const a = modalSelected;
    addEquip({name: a.name_ko, qty:1, bulk: typeof a.bulk==='number'?a.bulk:(a.bulk==='L'?0.1:0), _type:'armor', _data:a});
  } else if (modalType==='equip-shield') {
    const s = modalSelected;
    addEquip({name: s.name_ko, qty:1, bulk: typeof s.bulk==='number'?s.bulk:(s.bulk==='L'?0.1:0), _type:'shield', _data:s});
  } else if (modalType==='equip-gear') {
    const g = modalSelected;
    addEquip({name: g.name_ko, qty:1, bulk: typeof g.bulk==='number'?g.bulk:(g.bulk==='L'?0.1:0), _data:g});
  }
  try { recalcAll(); } catch(e) { console.error('confirmModal recalcAll error:', e); }
  closeModal();
  // 모달 닫은 후 최종 렌더링 보장
  if (typeof renderFeats === 'function') renderFeats();
  if (typeof renderSpells === 'function') renderSpells();
  save();
}

function closeModal() {
  // 방어구 옵션 모달: ✕/바깥클릭 = 취소(스냅샷 복원) + 표준 body 복원 후 종료
  if (modalType === 'armor-opt' && typeof closeArmorOptions === 'function') { closeArmorOptions(true); return; }
  const wasBoost = (modalType === 'boost');
  // ⚠ 모든 .modal* / .btn-confirm 셀렉터는 메인 오버레이(#modal-overlay)로 스코프한다.
  //    페이지에 .modal/.modal-footer/.modal-close/.btn-confirm이 여러 개(#lore-modal이 DOM상 #modal-overlay보다 먼저)라
  //    비스코프 document.querySelector(...)는 엉뚱한 모달(지식 모달)을 잡아 메인 모달을 리셋하지 못한다.
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.add('hidden');
  // 닫기/취소/footer 복원 (spell_cantrip에서 숨겼을 수 있음)
  const closeBtn = overlay.querySelector('#modal-overlay .modal-close');
  const closeBtnM = document.getElementById('modal-close-m');
  const footer = overlay.querySelector('#modal-overlay .modal-footer');
  if (closeBtn) closeBtn.style.display = '';
  if (closeBtnM) closeBtnM.style.display = '';
  if (footer) footer.style.display = '';
  // Clean up equip-browse
  const eqTabs = document.getElementById('equip-tab-container');
  if (eqTabs) eqTabs.style.display = 'none';
  if (typeof _hideCustomEquipForm === 'function') _hideCustomEquipForm();
  // ⚠ 직전 모달 내용(#modal-options)을 반드시 비운다 — 안 비우면 다음 모달의 렌더가
  //    스킵/예외/지연될 때 이전 모달 내용이 그대로 노출된다("장비 추가 눌렀는데 이전 모달이 뜸").
  const optsEl = document.getElementById('modal-options');
  if (optsEl) optsEl.innerHTML = '';
  // footer 버튼 항상 초기화
  if (footer) {
    footer.innerHTML = '<button class="btn btn-cancel" onclick="closeModal()">닫기</button><button class="btn btn-confirm" onclick="confirmModal()">선택</button>';
  }
  modalType = null;
  modalSelected = null;
  // Clear growth pending state
  growthPendingLevel = null;
  growthPendingKey = null;
  growthPendingFeatType = null;
  _spellSlotPending = null;
  const confirmBtn = overlay.querySelector('#modal-overlay .btn-confirm');
  if (confirmBtn) confirmBtn.style.display = '';
  // Restore modal size
  const modalEl = overlay.querySelector('#modal-overlay .modal');
  if (modalEl) { modalEl.style.maxWidth = ''; modalEl.style.height = ''; }
  // Restore list/detail to default state
  const listEl = overlay.querySelector('#modal-overlay .modal-list');
  if (listEl) { listEl.style.display = ''; listEl.style.width = ''; listEl.style.borderRight = ''; }
  const detailEl = document.getElementById('modal-detail');
  if (detailEl) { detailEl.style.display = ''; detailEl.innerHTML = '<div class="modal-detail-empty">항목을 선택하면 상세 정보가 표시됩니다.</div>'; }
  const searchEl = document.getElementById('modal-search');
  if (searchEl) searchEl.style.display = '';
  // Mobile: reset detail-open + 주문 기억 마커
  const body = document.getElementById('modal-body');
  if (body) { body.classList.remove('detail-open'); body.classList.remove('mem-modal'); }
  // 증강 모달 닫을 때 성장 계획 + 수치 갱신
  if (wasBoost) { renderGrowthPlan(); recalcAll(); }
}

document.getElementById('modal-overlay').addEventListener('click', function(e) {
  if (e.target === this) {
    // 필수 선택 모달이면 닫지 않음 (footer가 숨겨진 상태 = 닫기 불가)
    const footer = document.querySelector('#modal-overlay .modal-footer');
    if (footer && footer.style.display === 'none') return;
    closeModal();
  }
});

// 모바일 모달 닫기 버튼: CSS media query로 제어 (JS MutationObserver 제거)

function applyClassDefaults(cls) {
  const saveMap = {fort:'prof-fort', ref:'prof-ref', will:'prof-will'};
  const rankMap = {'미숙련':'0','숙련':'2','전문가':'4','달인':'6','전설':'8'};
  for (const [save, profId] of Object.entries(saveMap)) {
    const el = document.getElementById(profId);
    if (el) el.value = rankMap[cls.saves[save]||'숙련']||'2';
  }
  const percEl = document.getElementById('prof-perc');
  if (percEl) percEl.value = rankMap[cls.perc||'숙련']||'2';
  const cdcEl = document.getElementById('prof-classdc');
  if (cdcEl) cdcEl.value = '2';
  if (cls.casting) {
    const spEl = document.getElementById('prof-spatk');
    if (spEl) spEl.value = '2';
    // 주문 계열 자동 설정
    const tradEl = document.getElementById('spell-tradition');
    if (tradEl && cls.tradition && cls.tradition !== 'any') tradEl.value = cls.tradition;
    // 시전 유형 자동 설정
    const typeEl = document.getElementById('spell-type');
    if (typeEl && cls.casting) typeEl.value = cls.casting;
    // 캔트립 슬롯 기본값
    state.cantripSlots = 5;
    // 기본 주문 슬롯 (레벨 1 기준: 랭크1 = 2슬롯)
    state.spellSlots = state.spellSlots || {};
    if (!state.spellSlots[1]) state.spellSlots[1] = 2;
  }
  const speedEl = document.getElementById('speed');
  if (speedEl && state.selectedAncestry) speedEl.value = state.selectedAncestry.speed;
  // 서브클래스 버튼 표시/초기화
  const subBtn = document.getElementById('btn-subclass');
  if (subBtn) {
    const hasSub = SUBCLASS_DB.some(s => s.class_id === cls.id);
    subBtn.style.display = hasSub ? '' : 'none';
    subBtn.textContent = '서브클래스 선택...';
    subBtn.classList.remove('filled');
    state.selectedSubclass = null;
  }
  // Weapon proficiencies based on class
  const wpDefaults = {
    fighter:   {simple:'4',martial:'4',advanced:'2',unarmed:'4'},
    champion:  {simple:'2',martial:'2',advanced:'0',unarmed:'2'},
    ranger:    {simple:'2',martial:'2',advanced:'0',unarmed:'2'},
    barbarian: {simple:'2',martial:'2',advanced:'0',unarmed:'2'},
    rogue:     {simple:'2',martial:'2',advanced:'0',unarmed:'2'},
    monk:      {simple:'2',martial:'0',advanced:'0',unarmed:'4'},
    swashbuckler:{simple:'2',martial:'2',advanced:'0',unarmed:'2'},
    investigator:{simple:'2',martial:'2',advanced:'0',unarmed:'2'},
    gunslinger:{simple:'2',martial:'2',advanced:'0',unarmed:'2'},
    inventor:  {simple:'2',martial:'2',advanced:'0',unarmed:'2'},
    magus:     {simple:'2',martial:'2',advanced:'0',unarmed:'2'},
    thaumaturge:{simple:'2',martial:'2',advanced:'0',unarmed:'2'},
    bard:      {simple:'2',martial:'0',advanced:'0',unarmed:'2'},
    cleric:    {simple:'2',martial:'0',advanced:'0',unarmed:'2'},
    druid:     {simple:'2',martial:'0',advanced:'0',unarmed:'2'},
    oracle:    {simple:'2',martial:'0',advanced:'0',unarmed:'2'},
    psychic:   {simple:'2',martial:'0',advanced:'0',unarmed:'2'},
    sorcerer:  {simple:'2',martial:'0',advanced:'0',unarmed:'2'},
    summoner:  {simple:'2',martial:'0',advanced:'0',unarmed:'2'},
    witch:     {simple:'2',martial:'0',advanced:'0',unarmed:'2'},
    wizard:    {simple:'2',martial:'0',advanced:'0',unarmed:'2'},
    kineticist:{simple:'2',martial:'0',advanced:'0',unarmed:'2'},
  };
  const clsId = (cls.id||cls.en||'').toLowerCase();
  const wp = wpDefaults[clsId] || {simple:'2',martial:'0',advanced:'0',unarmed:'2'};
  ['simple','martial','advanced','unarmed'].forEach(c => {
    const el = document.getElementById('prof-weapon-'+c);
    if (el) el.value = wp[c];
  });
  initWeaponProfBadges();

  // Armor proficiencies based on class
  const apDefaults = {
    fighter:     {light:'2',medium:'2',heavy:'2',unarmored:'2'},
    champion:    {light:'2',medium:'2',heavy:'2',unarmored:'2'},
    ranger:      {light:'2',medium:'2',heavy:'0',unarmored:'2'},
    barbarian:   {light:'2',medium:'2',heavy:'0',unarmored:'2'},
    rogue:       {light:'2',medium:'0',heavy:'0',unarmored:'2'},
    monk:        {light:'0',medium:'0',heavy:'0',unarmored:'4'},
    swashbuckler:{light:'2',medium:'0',heavy:'0',unarmored:'2'},
    investigator:{light:'2',medium:'0',heavy:'0',unarmored:'2'},
    gunslinger:  {light:'2',medium:'2',heavy:'0',unarmored:'2'},
    inventor:    {light:'2',medium:'2',heavy:'2',unarmored:'2'},
    magus:       {light:'2',medium:'0',heavy:'0',unarmored:'2'},
    thaumaturge: {light:'2',medium:'0',heavy:'0',unarmored:'2'},
    bard:        {light:'2',medium:'0',heavy:'0',unarmored:'2'},
    cleric:      {light:'2',medium:'2',heavy:'0',unarmored:'2'},
    druid:       {light:'2',medium:'2',heavy:'0',unarmored:'2'},
    oracle:      {light:'0',medium:'0',heavy:'0',unarmored:'2'},
    psychic:     {light:'0',medium:'0',heavy:'0',unarmored:'2'},
    sorcerer:    {light:'0',medium:'0',heavy:'0',unarmored:'2'},
    summoner:    {light:'0',medium:'0',heavy:'0',unarmored:'2'},
    witch:       {light:'0',medium:'0',heavy:'0',unarmored:'2'},
    wizard:      {light:'0',medium:'0',heavy:'0',unarmored:'2'},
    kineticist:  {light:'0',medium:'0',heavy:'0',unarmored:'2'},
  };
  const ap = apDefaults[clsId] || {light:'0',medium:'0',heavy:'0',unarmored:'2'};
  ['light','medium','heavy','unarmored'].forEach(c => {
    const el = document.getElementById('prof-armor-'+c);
    if (el) el.value = ap[c];
  });
  initArmorProfBadges();
  renderArmorCard();

  // 핵심 능력치: 단일 고정이면 자동 설정, OR이면 사용자 선택 대기 (능력치 증강 모달 드롭다운에서 선택)
  const keys = cls.key_attrs || [];
  if (keys.length === 1) state.boosts.cls = keys[0];
  // 길이 2+ (OR)는 기존 선택 보존 또는 빈 상태로 둠 (renderBoostModal에서 사용자 선택)
  // 고정 클래스 기술 숙련은 rebuildCoreEffects(출처기반, _classGrantedSkills)가 재파생 — 명령형 부여 제거(v0.134).
  // 초기 base(클래스 부여 수)만 세팅 — 지능 수정치 가산은 rebuildCoreEffects가 반응형으로 재계산(recalcAll 시).
  state.trainableSkillSlots = cls.free_skill_count || 0;
  updateHP();
  updateSpellSlotsForClass();
  recalcSkills();
}

// 혈통 부가 정보 요약 텍스트 (v528~ specials 컬럼 제거 후 features/grantWeapon에서 파생)
function _summarizeAncestryExtras(anc) {
  if (!anc) return '';
  const lines = [];
  if (anc.grantWeapon) {
    const w = (typeof getWeapon === 'function') ? getWeapon(anc.grantWeapon) : null;
    // FVTT 혈통 내장 items가 무기가 아닐 수 있음 → 무기로 해소될 때만 표시(레거시 데이터는 항상 표시)
    if (w) lines.push(`무료 획득: ${w.name_ko}`);
    else if (!anc._fvtt) lines.push(`무료 획득: ${anc.grantWeapon}`);
  }
  for (const fid of (anc.features || [])) {
    const f = (typeof getFeat === 'function') ? getFeat(fid) : null;
    lines.push(`자동 부여: ${f?.name_ko || fid}`);
  }
  if (anc.free_boosts) lines.push(`자유 속성 증강 ${anc.free_boosts}개`);
  if (anc.bonusLangs) lines.push(`추가 언어 ${anc.bonusLangs}+INT개`);
  return lines.join('\n');
}

function applyAncestryDefaults(anc) {
  const speedEl = document.getElementById('speed');
  if (speedEl) speedEl.value = anc.speed;
  // Save vision and size to state
  state.vision = anc.vision || 'none';
  state.size = anc.size || '중형';
  const langEl = document.getElementById('f-languages');
  if (langEl && !langEl.value) {
    const visionKo = (typeof VISION_KO !== 'undefined' && VISION_KO[anc.vision]) || anc.vision || '없음';
    const extras = _summarizeAncestryExtras(anc);
    langEl.value = [
      `특성: ${(anc.traits||[]).join(', ')}`,
      `크기: ${anc.size}`,
      `감각: ${visionKo}`,
      extras
    ].filter(Boolean).join('\n');
  }
  // 정규화된 enum 직접 사용 (boosts=고정, flaws=고정, boost_choices/free_boosts는 모달에서 처리)
  state.boosts.ancFixed = [...(anc.boosts || [])];
  state.boosts.ancFlaw = [...(anc.flaws || [])];
  state.boosts.ancFree = []; // reset free boost
  updateHP();
}

function applyHeritageEffects(h) {
  if (!h) return;
  try {
  // 유산이 주는 것(시야·기술·재주)은 매 recalcAll 에서 다시 계산한다. 선천 주문과 그 선택은 코어 몫이다.
  recalcAll();
  renderFeats();
  if (typeof renderSpells === 'function') renderSpells();
  } catch(e) { console.error('applyHeritageEffects error:', e); }
}

function applyBackgroundInfo(bg) {
  const beff = (typeof getBackgroundEffects === 'function') ? getBackgroundEffects(bg) : {};
  // 노트에 배경 정보 표시 (1회성 UI)
  const notesEl = document.getElementById('f-notes');
  if (notesEl && !notesEl.value) {
    const boostKo = [
      ...(beff.boosts || []).map(k => ATTR_KO[k]),
      ...(beff.boost_choices || []).map(g => g.map(k => ATTR_KO[k]).join(' 또는 ')),
      ...Array(beff.free_boosts || 0).fill('자유'),
    ].join(', ');
    const skillsKo = [
      ...(beff.fixed_skills || []).map(id => (typeof SKILLS !== 'undefined' ? (SKILLS.find(s=>s.id===id)?.name || id) : id)),
      ...(beff.choice_skill_groups || []).map(g => g.map(id => (typeof SKILLS !== 'undefined' ? (SKILLS.find(s=>s.id===id)?.name || id) : id)).join(' 또는 ')),
      ...(beff.fixed_lores || []).map(l => ((typeof getLoreKo === 'function') ? getLoreKo(l) : l) + ' 지식'),
      ...(beff.choice_lore ? ['원하는 지식 1개'] : []),
    ].join(', ');
    const fd = beff.feat_id ? getFeat(beff.feat_id) : null;
    const featKo = fd ? fd.name_ko : (beff.feat_id || '—');
    notesEl.value = `[배경: ${bg.name}]\n속성 증강: ${boostKo}\n기술: ${skillsKo}\n기술 재주: ${featKo}`;
  }
  // growth plan에 배경 재주 저장 (1회성, feat_id 기반)
  if (beff.feat_id) {
    const fd = getFeat(beff.feat_id);
    if (fd) {
      if (!state.growth[1]) state.growth[1] = {};
      state.growth[1].bgSkillFeat = `${fd.name_ko} (${fd.name_en})`;
    }
  }
  // 기술/지식/재주 적용은 rebuildCoreEffects()가 매 recalcAll마다 재파생
  recalcAll();
  renderFeats();
  renderGrowthPlan();
}

function getClassSpellData() {
  if (!state.selectedClass) return null;
  const cid = state.selectedClass.id;
  const lv = getLevel();
  if (typeof CLASS_SPELL_TABLE !== 'undefined' && CLASS_SPELL_TABLE[cid]) {
    return CLASS_SPELL_TABLE[cid][Math.min(lv,20)] || null;
  }
  return null;
}

// 지금 클래스·레벨·서브클래스의 하루 주문 슬롯. 계산 코어와 같은 함수(PFCore.slotsFor)를 쓴다 — 표는 data/derived/spell_slots.json.
//   반환 { slots:{랭크:개수}, bonus:{랭크:덤}, cantrips } — 표가 없는 클래스(6권 밖)는 null.
function _coreSpellSlots() {
  const cls = state.selectedClass; if (!cls) return null;
  if (!cls.casting) {   // 주문 시전 헌신: 계산 코어가 낸 항목(캔트립 2개 + 기본·전문가·달인 주문 시전 재주의 슬롯)
    const c = (typeof castMain === 'function') ? castMain() : null;
    return (c && c.source === 'archetype') ? { slots: c.slots || {}, bonus: {}, cantrips: c.cantrips || 2, archetype: true } : null;
  }
  if (typeof PFCore === 'undefined' || !PFCore.slotsFor) return null;
  const sub = (state.selectedSubclass && state.selectedSubclass.class_id === cls.id) ? state.selectedSubclass.id : null;
  return PFCore.slotsFor(cls.id, Math.max(1, Math.min(20, getLevel())), sub);
}
// 재주로 늘어난 캔트립 수(모든 레벨 합)
function _cantripBonusTotal() { let n = 0; const lv = getLevel(); for (let l = 1; l <= lv; l++) n += _getCantripBonusAtLevel(l); return n; }

function updateSpellSlotsForClass() {
  if (!state.selectedClass) return;
  const core = _coreSpellSlots();
  if (!state.selectedClass.casting && !core) return;
  const data = core ? null : getClassSpellData();
  const lv = getLevel();
  state.spellSlots = state.spellSlots || {};
  if (core) {
    for (let r = 1; r <= 10; r++) state.spellSlots[r] = core.slots[r] || 0;
    state.cantripSlots = core.archetype ? (core.cantrips || 2) : (core.cantrips || 5) + _cantripBonusTotal();
    // 덤 슬롯(위저드 교육과정: 시전할 수 있는 각 랭크에 +1, 그 학파 주문 전용). 통합 이론 학파에는 없다.
    const set = {}; for (const r in core.bonus) set[r] = true;
    state._curriculumSlotRanks = Object.keys(set).length ? set : null;
  } else if (data) {
    // 표가 코어에 없는 클래스(6권 밖) — CLASS_SPELL_TABLE
    for (let r = 1; r <= 10; r++) state.spellSlots[r] = data.slots[r-1] || 0;
    state.cantripSlots = (data.cantrips || 5) + _cantripBonusTotal();
    state._curriculumSlotRanks = null;
  } else {
    // CLASS_SPELL_TABLE에 없는 클래스 — 범용 폴백
    const slots = [
      [2,0,0,0,0,0,0,0,0,0],[3,0,0,0,0,0,0,0,0,0],[3,2,0,0,0,0,0,0,0,0],
      [3,3,0,0,0,0,0,0,0,0],[3,3,2,0,0,0,0,0,0,0],[3,3,3,0,0,0,0,0,0,0],
      [3,3,3,2,0,0,0,0,0,0],[3,3,3,3,0,0,0,0,0,0],[3,3,3,3,2,0,0,0,0,0],
      [3,3,3,3,3,0,0,0,0,0],[3,3,3,3,3,2,0,0,0,0],[3,3,3,3,3,3,0,0,0,0],
      [3,3,3,3,3,3,2,0,0,0],[3,3,3,3,3,3,3,0,0,0],[3,3,3,3,3,3,3,2,0,0],
      [3,3,3,3,3,3,3,3,0,0],[3,3,3,3,3,3,3,3,2,0],[3,3,3,3,3,3,3,3,3,0],
      [3,3,3,3,3,3,3,3,3,1],[3,3,3,3,3,3,3,3,3,1],
    ];
    const row = slots[Math.min(lv,20)-1] || slots[0];
    for (let r = 1; r <= 10; r++) {
      state.spellSlots[r] = row[r-1] || 0;
    }
  }
  renderSpells();
}

// ═══════════════════════════════════════════════
//  TAB NAVIGATION
// ═══════════════════════════════════════════════

// switchTab is overridden below with Pathbuilder layout support

// ═══════════════════════════════════════════════
//  ACTIONS TAB
// ═══════════════════════════════════════════════

let _actionFilter = 'all';
let _actionShowLocked = false;  // 행동: 기본=사용 가능한 것만, 체크 시 사용 못하는 것도 표시
let _condActiveOnly = false;    // 상태이상: 적용 중인 것만
let _tgActiveOnly = false;      // 효과: 켜진 것만

function setActionFilter(f, btn) {
  _actionFilter = f;
  document.querySelectorAll('#action-filter-bar button.af-eco').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderActions();
}

// 우측 끝 체크박스: 행동 탭이면 "사용 가능한 것만", 상태이상 탭이면 "적용 중인 것만"
function toggleActionExtraFilter(cb) {
  if (_actionFilter === 'conditions') _condActiveOnly = cb.checked;
  else if (_actionFilter === 'toggles') _tgActiveOnly = cb.checked;
  else _actionShowLocked = cb.checked;
  renderActions();
}

// 컨텍스트(행동/상태이상)에 따라 체크박스 라벨·상태 동기화
function _syncActionExtraFilter() {
  const lbl = document.getElementById('action-extra-label');
  const cb = document.getElementById('action-extra-check');
  const wrap = document.getElementById('action-extra-filter');
  if (!lbl || !cb) return;
  if (_actionFilter === 'conditions') {
    lbl.textContent = '적용 중인 것만';
    cb.checked = _condActiveOnly;
    if (wrap) wrap.title = '적용 중인 상태이상만 표시';
  } else if (_actionFilter === 'toggles') {
    lbl.textContent = '켜진 것만';
    cb.checked = _tgActiveOnly;
    if (wrap) wrap.title = '지금 켜져 있는 효과만 표시';
  } else {
    lbl.textContent = '사용 못하는 것도 보기';
    cb.checked = _actionShowLocked;
    if (wrap) wrap.title = '재주·유산·숙련이 없어 아직 못 쓰는 행동도 표시';
  }
}

// ── 효과 탭: 재주·특성이 주는 켜고 끄는 효과 (계산 코어 sheet.toggles) ──
//   켜면 그 효과가 수치(명중·피해·AC 등)에 바로 들어간다. 매일 고르는 것(임시 숙련 등)은 고르기만 한다.
function _coreToggleList() {
  if (typeof PFBridge === 'undefined') return [];
  let S = null; try { S = PFBridge.current(); } catch (e) { S = null; }
  return ((S && S.toggles) || []).filter(t => t.available && !t.situation);   // 상황 칸으로 옮겨 보여 주는 것은 뺀다
}
function _syncToggleDot() {
  const b = document.getElementById('af-toggles-btn'); if (!b) return;
  const list = _coreToggleList(), sits = _coreSituations();
  b.style.display = (list.length || sits.length) ? '' : 'none';
  b.classList.toggle('has-on', list.some(t => t.on && !t.always) || sits.some(x => x.on));
}
function _coreTogglesHtml() {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const list = _coreToggleList().filter(t => !_tgActiveOnly || t.on);
  const sits = _coreSituations().filter(x => !_tgActiveOnly || x.on);
  if (!list.length && !sits.length) return `<div style="padding:16px;color:var(--text2);font-size:12px;text-align:center;">${_tgActiveOnly ? '켜진 효과가 없습니다.' : '켜고 끌 효과가 없습니다.'}</div>`;
  let html = '';
  if (sits.length) {
    // 상황: 대상의 상태처럼 시트 밖에서 정해지는 조건. 켜면 그 조건이 걸린 효과(암습 등)가 수치에 들어간다.
    html += '<div class="tg-sec-h">상황</div><div class="actions-grid">';
    for (const x of sits) {
      const c = (typeof CONDITIONS_DATA !== 'undefined') ? CONDITIONS_DATA.find(y => y && y.id === x.condition) : null;
      const ico = (c && typeof iconImg === 'function' && iconImg('condition', c)) || '<span class="item-icon" style="display:inline-flex;align-items:center;justify-content:center;font-size:14px;background:var(--bg4);">◎</span>';
      html += `<div class="action-card cond-card tg-card${x.on ? ' on' : ''}" style="cursor:pointer;${x.on ? '' : 'opacity:0.75;'}" onclick="_onCoreSituation('${esc(x.key)}')">
        <div class="action-card-head">${ico}<div style="flex:1;min-width:0;"><div class="action-name-ko">${esc(x.label)}</div></div>${x.on ? '<span style="font-size:10px;color:var(--accent);font-weight:700;flex-shrink:0;">켜짐</span>' : ''}</div>
      </div>`;
    }
    html += '</div>';
    if (list.length) html += '<div class="tg-sec-h">효과</div>';
  }
  html += '<div class="actions-grid">';
  for (const t of list) {
    const fd = (typeof PF2eFeat !== 'undefined' && PF2eFeat.getFeatLegacy) ? PF2eFeat.getFeatLegacy(t.item) : null;
    const ico = (fd && typeof iconImg === 'function' && iconImg('feat', fd)) || '<span class="item-icon" style="display:inline-flex;align-items:center;justify-content:center;font-size:14px;background:var(--bg4);">✦</span>';
    const opt = esc(t.option);
    const picks = t.suboptions || [];
    let status = '';
    if (t.always) status = `<span style="font-size:10px;color:var(--text2);flex-shrink:0;">${picks.length ? '하나 선택' : '항상 적용'}</span>`;
    else if (t.on) status = `<span style="font-size:10px;color:var(--accent);font-weight:700;flex-shrink:0;">켜짐</span>`;
    let sub = '';
    if (picks.length && (t.always || t.on)) {
      if (picks.length === 1 && !t.always) sub = `<div class="action-summary">${esc(picks[0].label)}</div>`;
      else sub = _chipSel(`<select class="tg-sub" onchange="_onCoreToggleSub('${opt}', this.value)">`
        + (t.always ? '<option value="">— 선택 —</option>' : '')
        + picks.map(o => `<option value="${esc(o.value)}"${o.value === t.sub ? ' selected' : ''}>${esc(o.label)}</option>`).join('') + `</select>`, { block: true });
    }
    const second = t.label !== t.itemName ? `<div class="action-name-en">${esc(t.itemName)}</div>` : '';
    const click = t.always ? '' : ` onclick="_onCoreToggle('${opt}')"`;
    html += `<div class="action-card cond-card tg-card${t.on && !t.always ? ' on' : ''}" style="${t.always ? 'cursor:default;' : 'cursor:pointer;'}${t.on || t.always ? '' : 'opacity:0.75;'}"${click}>
      <div class="action-card-head">${ico}
        <div style="flex:1;min-width:0;"><div class="action-name-ko">${esc(t.label)}</div>${second}</div>
        ${status}
      </div>${sub}
    </div>`;
  }
  return html + '</div>';
}
function _coreSituations() {
  if (typeof PFBridge === 'undefined') return [];
  let S = null; try { S = PFBridge.current(); } catch (e) { S = null; }
  return (S && S.situations) || [];
}
function _onCoreSituation(key) {
  if (!state.coreToggles) state.coreToggles = {};
  if (state.coreToggles[key]) delete state.coreToggles[key]; else state.coreToggles[key] = true;
  _afterCondChange();
}
function _onCoreToggle(option) {
  const t = _coreToggleList().find(x => x.option === option); if (!t || t.always) return;
  if (!state.coreToggles) state.coreToggles = {};
  state.coreToggles[option] = !t.on;
  _afterCondChange();
}
function _setCoreToggleSub(option, val) {
  const lf = (typeof PFBridge !== 'undefined' && PFBridge.legacyDaily) ? PFBridge.legacyDaily(option) : null;
  if (lf) state[lf] = val || null;
  else { if (!state.coreToggles) state.coreToggles = {}; if (val) state.coreToggles[option + ':sub'] = val; else delete state.coreToggles[option + ':sub']; }
}
function _onCoreToggleSub(option, val) { _setCoreToggleSub(option, val); _afterCondChange(); }

// ── 상태이상 탭: 카드 클릭으로 on/off, 수치형은 스테퍼로 횟수 증감 ──
function _afterCondChange() {
  if (typeof recalcAll === 'function') recalcAll();   // 상태이상이 파생 스탯에 반영(공포/메스꺼움/서투름/약화/현기증 등)
  else if (typeof buildConditions === 'function') buildConditions();
  if (typeof save === 'function') save();
  renderActions();                                    // 상태이상 탭 갱신
}
function toggleCardCondition(name) {
  const c = CONDITIONS_DATA.find(x => x.name === name);
  if (!c || c.auto) return;
  const cur = parseInt(state.conditions[name] || 0);
  const isOn = c.valued ? cur > 0 : !!cur;
  state.conditions[name] = isOn ? 0 : 1;              // 끄기 → 0, 켜기 → 1(수치형 시작값 1)
  _afterCondChange();
}
function stepCardCondition(name, delta) {
  const c = CONDITIONS_DATA.find(x => x.name === name);
  if (!c || !c.valued || c.auto) return;
  const maxN = c.max || 4;
  let cur = parseInt(state.conditions[name] || 0);
  cur = Math.max(0, Math.min(maxN, cur + delta));     // 0이면 자동으로 꺼짐
  state.conditions[name] = cur;
  _afterCondChange();
}

// 행동비용→아이콘: 단일 정본 getActionIcons(cs_ui)로 위임(원칙#1, COST_ICON 흡수).
function getActionCostIcon(cost) {
  return (typeof getActionIcons === 'function') ? getActionIcons(cost) : cost;
}

function getSkillRank(skillId) {
  const el = document.getElementById('sk-prof-' + skillId);
  return el ? parseInt(el.value) || 0 : 0;
}

// 보유 재주 slug 집합 — 이름 편집에도 안전(featSlug가 저장 id/이름을 카탈로그 slug로 해소).
function getLearnedFeatSlugs() {
  const slugs = new Set();
  Object.values(state.feats).forEach(arr => {
    arr.forEach(f => { const s = (typeof featSlug === 'function') ? featSlug(f) : (f && f.id); if (s) { slugs.add(s); const fd = (typeof getFeat === 'function') ? getFeat(s) : null; if (fd && fd.aliasSlug) slugs.add('alias:' + fd.aliasSlug); } });
  });
  // 규칙으로 받은 재주(「타고난 야망」이 주는 클래스 재주, 헌신이 주는 재주 등)도 가진 재주다 — 계산 코어의 항목 목록에서 읽는다
  try {
    const S = (typeof PFBridge !== 'undefined' && PFBridge.enabled !== false && PFBridge.current) ? PFBridge.current() : null;
    if (S && Array.isArray(S.items)) for (const it of S.items) { if (it.type !== 'feat' || !it.slug) continue; slugs.add(it.slug); if (it.alias) slugs.add('alias:' + it.alias); }
  } catch (e) {}
  return slugs;
}

function isActionAvailable(action) {
  if (action.req_heritage) {
    if (!state.selectedHeritage || state.selectedHeritage.id !== action.req_heritage) return false;
  }
  if (action.req_feat) {
    // req_feat = slug(신) 또는 이름(구/큐레이션) — featSlug로 해소해 보유 slug와 대조.
    const learned = getLearnedFeatSlugs();
    const want = (typeof featSlug === 'function') ? featSlug(action.req_feat) : action.req_feat;
    // 이름이 같은 재주와 클래스 특성(일반 재주 「방패 막기」 ↔ 클래스 특성 「방패 막기」)은 어느 쪽을 가졌든 같은 행동을 쓴다
    const wf = (typeof getFeat === 'function') ? getFeat(want) : null;
    if (!learned.has(want) && !(wf && wf.aliasSlug && learned.has(wf.aliasSlug)) && !learned.has('alias:' + want)) return false;
  }
  if (action.req_skill) {
    if (getSkillRank(action.req_skill) < action.req_rank) return false;
  }
  return true;
}

function isGrantedAction(action) {
  return !!(action.req_feat || action.req_heritage || action.cat === 'heritage' || action._grantedBySub);
}

function renderActions() {
  const container = document.getElementById('actions-content');
  if (!container) return;

  _syncActionExtraFilter();

  _syncToggleDot();
  if (_actionFilter === 'toggles') { container.innerHTML = _coreTogglesHtml(); return; }

  // Conditions reference tab — 행동 카드 형식 + FVTT 상태이상 아이콘
  if (_actionFilter === 'conditions') {
    const rows = CONDITIONS_DATA
      .filter(c => !c.class_only || (state.selectedClass && state.selectedClass.id === c.class_only))  // 클래스 전용 상태이상(저주에 묶인=오라클)은 해당 클래스에서만
      .map(c => {
      const val = state.conditions[c.name] || 0;
      const isActive = c.valued ? val > 0 : !!val;
      return { c, val, isActive };
    }).filter(o => !_condActiveOnly || o.isActive);

    let html = '<div class="actions-grid">';
    rows.forEach(({ c, val, isActive }) => {
      const maxN = c.max || 4;
      const maxStr = c.valued ? ` (최대 ${maxN})` : '';
      const ico = (typeof iconImg === 'function' && iconImg('condition', c)) ||
        '<span class="item-icon" style="display:inline-flex;align-items:center;justify-content:center;font-size:14px;background:var(--bg4);">⚠</span>';
      const activeStyle = isActive ? 'border-left:3px solid var(--red);background:var(--red-bg);' : '';
      const dimStyle = isActive ? '' : 'opacity:0.7;';
      const desc = (typeof resolveDescRefs === 'function') ? resolveDescRefs(c.desc) : c.desc;
      const clickable = !c.auto;          // 과적 등 자동 상태이상은 클릭 토글 불가(부피로 관리)
      const onClick = clickable ? ` onclick="toggleCardCondition('${c.name}')"` : '';
      const cursorStyle = clickable ? 'cursor:pointer;' : 'cursor:default;';
      // 우측: 자동=잠금 / 수치형 활성=스테퍼 / 단순 활성=적용 중
      let statusHtml = '';
      if (c.auto) {
        statusHtml = `<span style="font-size:10px;color:var(--text2);flex-shrink:0;" title="부피에 따라 자동 적용/해제">🔒 자동${isActive?' 적용':''}</span>`;
      } else if (isActive && c.valued) {
        statusHtml = `<span class="cond-stepper" style="flex-shrink:0;">`
          + `<button onclick="event.stopPropagation();stepCardCondition('${c.name}',-1)" title="감소">−</button>`
          + `<span class="cond-stepper-val">${val}</span>`
          + `<button onclick="event.stopPropagation();stepCardCondition('${c.name}',1)"${val>=maxN?' disabled':''} title="증가">＋</button>`
          + `</span>`;
      } else if (isActive) {
        statusHtml = `<span style="font-size:10px;color:var(--red);font-weight:700;flex-shrink:0;">적용 중</span>`;
      }
      html += `<div class="action-card cond-card${isActive?' on':''}" style="${dimStyle}${activeStyle}${cursorStyle}"${onClick}>
        <div class="action-card-head">
          ${ico}
          <div style="flex:1;min-width:0;">
            <div class="action-name-ko"${isActive?' style="color:var(--red-light);"':''}>${c.name}${(c.valued&&val)?' '+val:''}</div>
            <div class="action-name-en">${c.en}${maxStr}</div>
          </div>
          ${statusHtml}
        </div>
        <div class="action-summary">${desc}</div>
      </div>`;
    });
    html += '</div>';
    if (!rows.length) html = `<div style="color:var(--text2);padding:16px;">${_condActiveOnly?'적용 중인 상태이상이 없습니다.':'상태이상 데이터가 없습니다.'}</div>`;
    container.innerHTML = html;
    return;
  }

  // 풀: 전체 행동(큐레이션) — 비용 필터는 동적 추가(재주/커스텀)까지 합친 뒤 마지막에 적용
  let visible = [...((typeof PF2eAction !== 'undefined' && PF2eAction.curatedList) ? PF2eAction.curatedList() : [])];

  // FVTT 이행(v0.44): 큐레이션 74개의 표시데이터를 FVTT actions 오버레이 단일 소스에서 해소.
  //   그룹/비용요건/기술게이트(cat_label·req_*)는 큐레이션 유지, 이름·비용·특성·설명은 FVTT.
  //   활동시간(1min/10min 등)은 FVTT actionType 미표현 → 표준 행동경제값만 교체(폴백=레거시).
  //   매칭 실패(재주 파생 등)는 레거시 필드 그대로 폴백. _fvttDesc=클릭 시 펼칠 전체 설명.
  if (typeof PF2eAction !== 'undefined' && PF2eAction.ready && PF2eAction.ready()) {
    const _STD_COST = new Set(['1', '2', '3', 'free', 'reaction']);
    visible = visible.map(a => {
      const fv = a.name_en && PF2eAction.getActionLegacy(a.name_en);
      if (!fv) return a;
      // FVTT desc가 텍스트 없는 스텁(<p></p> 등, 실제 설명이 재주쪽인 경우)이면 레거시 summary 유지
      const _fvHasText = fv.desc && fv.desc.replace(/<[^>]+>/g, '').trim();
      return Object.assign({}, a, {
        name_ko: fv.name_ko || a.name_ko,
        cost: _STD_COST.has(fv.cost) ? fv.cost : a.cost,
        traits: (fv.traits && fv.traits.length) ? fv.traits : a.traits,
        _fvttDesc: _fvHasText ? fv.desc : '',
        _fvtt: true,
      });
    });
  }

  // 보유 재주 중 행동인 것 동적 추가 (ACTION_DB에 없는 것만) — 보유 재주 객체를 slug로 카탈로그 조회
  if (typeof getFeat === 'function') {
    const existingIds = new Set(visible.map(a => a.id));
    Object.values(state.feats).flat().forEach(lf => {
      if (!lf) return;
      const fd = getFeat(lf.id || (lf.name || '').split(' (')[0].trim());  // slug 우선 해소
      if (!fd) return;
      // 행동 비용: 레거시 actionCost 또는 FVTT actionType/actions에서 도출
      const cost = fd.actionCost || (fd.actionType === 'reaction' ? 'reaction'
        : fd.actionType === 'free' ? 'free'
        : (fd.actions != null ? String(fd.actions) : null));   // '1'|'2'|'3' — 비용 필터 값과 같은 표기
      if (!cost) return;
      const id = 'feat-auto-' + fd.id;  // slug 기반 id(이름 드리프트 무관)
      if (fd.aliasSlug && existingIds.has(fd.aliasSlug)) return;   // 같은 이름의 행동 카드가 이미 나와 있다(반응 타격)
      if (existingIds.has(id)) return;
      existingIds.add(id);
      const desc = (fd.desc||fd.summary||'').replace(/^\[(?:반응|1행동|2행동|3행동|자유 행동)\]\s*/, '');
      visible.push({
        id, cat:'feat', cat_label:'재주 행동', name_ko: fd.name_ko, name_en: fd.name_en,
        cost, traits: fd.traits||[], req_skill:null, req_rank:0, req_feat: fd.id, req_feat_name: fd.name_ko,
        summary: desc
      });
    });
  }

  // 서브클래스(챔피언 원인 등)가 부여하는 카탈로그 행동 — 성장표(subclass_progression) grant_actions 직접 소스 → 액션 탭 표시.
  //   챔피언의 반응(원인별): 보복적 타격/이기적인 방패/파괴적 복수 등. desc는 actionToLegacy가 enrich(@link 해소).
  //   효과(자동화) 탭 경유 안 함(성장표 자체가 효과) — 재주·아이템 전용 효과 탭과 구조 분리.
  if (state.selectedSubclass && state.selectedSubclass.id && typeof PF2eClass !== 'undefined' && PF2eClass.subclassGrantTable
      && typeof PF2eAction !== 'undefined' && PF2eAction.getActionLegacy) {
    const existingIdsA = new Set(visible.map(a => a.id));
    const _subKind = state.selectedSubclass.subclass_type || '서브클래스';
    const _subLv = (typeof getLevel === 'function') ? getLevel() : 20;
    PF2eClass.subclassGrantTable(state.selectedSubclass.id, _subLv).actions.forEach(ar => {
      if (!ar.slug) return;
      const la = PF2eAction.getActionLegacy(ar.slug);
      if (!la) return;
      const id = 'sub-action-' + ar.slug;
      if (existingIdsA.has(id)) return;
      existingIdsA.add(id);
      visible.push({
        id, cat: 'feat', cat_label: _subKind + ' 부여', name_ko: la.name_ko, name_en: la.name_en,
        cost: la.cost || 'reaction', traits: la.traits || [], req_skill: null, req_rank: 0,
        // 서브클래스는 확정 선택이므로 무조건 사용 가능(req_feat로 잠그지 않음). 부여 출처는 _grantedBySub로 표시.
        _grantedBySub: state.selectedSubclass.name_ko || _subKind,
        summary: la.desc || '', _fvttDesc: la.desc || '',
      });
    });
  }

  // 계산 코어의 항목 목록에서: 규칙으로 받은 행동(원인의 반응, 유산·혈통의 행동, 특성이 주는 행동)과 받은 재주 가운데 행동인 것.
  //   위 옛 경로가 이미 넣은 것은 영문 이름으로 걸러 낸다. 받은 곳(출처)은 코어의 grantedBy 로 적는다.
  try {
    const S = (typeof PFBridge !== 'undefined' && PFBridge.current) ? PFBridge.current() : null;
    if (S && Array.isArray(S.items) && typeof PF2eAction !== 'undefined' && PF2eAction.getActionLegacy) {
      const have = new Set(visible.map(a => String(a.name_en || '').toLowerCase()));
      const srcName = slug => { const x = S.items.find(i => i.slug === slug); return x ? String(x.name || '').split(' (')[0] : ''; };
      for (const it of S.items) {
        if (it.type !== 'action' && it.type !== 'feat') continue;
        const at = it.actionType; if (!at || at === 'passive') continue;
        const cost = at === 'reaction' ? 'reaction' : at === 'free' ? 'free' : String(it.actions || 1);
        const la = it.type === 'action' ? PF2eAction.getActionLegacy(it.slug) : (typeof getFeat === 'function' ? getFeat(it.slug) : null);
        if (!la) continue;
        const key = String(la.name_en || it.nameEn || '').toLowerCase(); if (!key || have.has(key)) continue; have.add(key);
        visible.push({
          id: 'core-' + it.slug, cat: 'feat', cat_label: '재주 행동', name_ko: la.name_ko || it.name, name_en: la.name_en || it.nameEn,
          cost, traits: la.traits || [], req_skill: null, req_rank: 0,
          _grantedBySub: it.grantedBy ? srcName(it.grantedBy) : '',
          summary: la.desc || la.summary || '', _fvttDesc: la.desc || '',
        });
      }
    }
  } catch (e) { console.warn('[행동 탭] 코어 항목 읽기 실패', e); }

  // _fb._customActions: 동적 행동 카드 추가
  if (state._fb?._customActions) {
    const existingIds2 = new Set(visible.map(a => a.id));
    state._fb._customActions.forEach(ca => {
      const featNameKo = ca.featName.split(' (')[0].trim();

      // actionName 기반: 행동 DB(카탈로그) 우선, 미스 시 부모 재주 desc 정규식 폴백
      if (ca.actionName) {
        // 보조 추출: 부모 재주 desc에서 영문명/비용/본문(폴백 + DB 키 확보)
        const fd = getFeat(featNameKo);
        let nameEn = '', cost = 'free', body = '';
        if (fd && fd.desc) {
          const marker = '<strong>' + ca.actionName + '</strong>';
          const idx = fd.desc.indexOf(marker);
          if (idx >= 0) {
            const section = fd.desc.substring(idx + marker.length);
            const enMatch = section.match(/^\(([^)]+)\)/);
            nameEn = enMatch ? enMatch[1] : '';
            const costMatch = section.match(/\[([^\]]+)\]/);
            const costMap = {'반응':'reaction','1행동':'1','2행동':'2','3행동':'3','자유 행동':'free'};
            cost = costMatch ? (costMap[costMatch[1]] || 'free') : 'free';
            body = section.replace(/^[^]*?\[.+?\]\s*(?:<br\s*\/?>)?\s*/, '');
          }
        }
        // DB 우선: 영문명(안정적) → 한글명 순으로 카탈로그 조회
        let fv = null;
        if (typeof PF2eAction !== 'undefined' && PF2eAction.ready && PF2eAction.ready()) {
          fv = (nameEn && PF2eAction.getActionLegacy(nameEn)) || PF2eAction.getActionLegacy(ca.actionName) || null;
        }
        // DB도 없고 desc 추출도 실패면 표시 안 함(기존 동작)
        if (!fv && !body) return;
        const name_ko = (fv && fv.name_ko) || ca.actionName;
        const name_en = (fv && fv.name_en) || nameEn;
        const finalCost = (fv && fv.cost) || cost;
        const summary = (fv && fv.desc) || body;
        const traits = (fv && fv.traits) || [];
        const id = 'custom-' + (name_en || name_ko).replace(/\s/g,'-');
        if (existingIds2.has(id)) return;
        existingIds2.add(id);
        visible.push({
          id, cat:'feat', cat_label:'재주 행동', name_ko, name_en,
          cost: finalCost, traits, req_skill:null, req_rank:0, req_feat: (typeof featSlug==='function'?featSlug(featNameKo):featNameKo), req_feat_name: featNameKo,
          summary
        });
        return;
      }

      // 레거시: summary 기반 (하위 호환) — ca.actionCost는 cs_feat_effects.js에서 부여 (v523~)
      const id = 'custom-' + (ca.featName||'').replace(/\s/g,'-');
      if (existingIds2.has(id)) return;
      existingIds2.add(id);
      const cost = ca.actionCost || 'free';
      const nameEnMatch = ca.featName.match(/\(([^)]+)\)$/);
      const nameEn = nameEnMatch ? nameEnMatch[1] : '';
      const desc = ca.summary.replace(/^\[.+?\]\s*/, '').replace(/^[^—]*—\s*/, '');
      visible.push({
        id, cat:'feat', cat_label:'재주 행동', name_ko: featNameKo, name_en: nameEn,
        cost, traits:[], req_skill:null, req_rank:0, req_feat: (typeof featSlug==='function'?featSlug(featNameKo):featNameKo), req_feat_name: featNameKo,
        summary: desc
      });
    });
  }

  // 활동(activity): 탐험/막간 특성 행동을 카탈로그에서 직접 파생(대원칙 0 — 데이터 파생, 하드코딩 목록 없음).
  //   정본 필터(PF.all)가 보유 6권 밖·오태깅을 이미 제외 → exploration/downtime 특성으로 그룹만 분류.
  //   큐레이션에 이미 있는 기술 활동(흔적 지우기·정보 수집·상처 치료 등)은 name_en 대조로 중복 제외.
  //   크리처 전용 활동(이름이 '('로 시작)은 제외. cost=passive라 '전체' 필터에서만 노출.
  if (typeof PF2eAction !== 'undefined' && PF2eAction.ready && PF2eAction.ready() && PF2eAction.actionList) {
    const _existN = new Set(visible.map(a => (a.name_en || '').toLowerCase()));
    PF2eAction.actionList().forEach(a => {
      const tv = (a._doc && a._doc.system && a._doc.system.traits && a._doc.system.traits.value) || [];
      const isExp = tv.includes('exploration'), isDt = tv.includes('downtime');
      if (!isExp && !isDt) return;
      if ((a.name_en || '').startsWith('(')) return;              // 크리처 전용 활동 제외
      const key = (a.name_en || '').toLowerCase();
      if (_existN.has(key)) return;                               // 기술 행동 등 이미 큐레이션에 존재
      _existN.add(key);
      visible.push({
        id: 'activity-' + a.id, cat: 'activity', cat_label: isExp ? '탐험 활동' : '막간 활동',
        name_ko: a.name_ko, name_en: a.name_en, cost: a.cost || 'passive',
        traits: a.traits || [], req_skill: null, req_rank: 0, req_feat: null,
        summary: a.desc || '', _fvttDesc: a.desc || '',
      });
    });
  }

  // '활동' 필터 — 탐험/막간 활동(cat==='activity')만. 조우 행동과 별도 뷰로 구분.
  // 그 외 행동경제(비용) 필터 — _actionFilter 값('1'|'2'|'3'|'free'|'reaction')이 곧 a.cost.
  // '전체'는 활동 포함 전부. 활동은 cost=passive라 비용 필터엔 안 잡히고 '활동'/'전체'에서만 노출.
  if (_actionFilter === 'activity') {
    visible = visible.filter(a => a.cat === 'activity');
  } else if (_actionFilter !== 'all') {
    visible = visible.filter(a => a.cost === _actionFilter);
  }

  // Group by cat_label, separate available vs locked
  const groups = {};
  visible.forEach(a => {
    if (!groups[a.cat_label]) groups[a.cat_label] = {available:[], locked:[]};
    if (isActionAvailable(a)) groups[a.cat_label].available.push(a);
    else groups[a.cat_label].locked.push(a);
  });

  const catOrder = ['재주 행동','유산 행동','기본 행동','운동 행동','곡예 행동','은신 행동','기만 행동','외교 행동','위협 행동','의학 행동','도둑질 행동','자연 행동','생존 행동','제작 행동','공연 행동','지식 행동','탐험 활동','막간 활동'];

  let html = '';
  const orderedGroups = [...catOrder.filter(k => groups[k]), ...Object.keys(groups).filter(k => !catOrder.includes(k))];

  orderedGroups.forEach(label => {
    const g = groups[label];
    const all = _actionShowLocked ? [...g.available, ...g.locked] : [...g.available];
    if (!all.length) return;
    html += `<div style="margin-bottom:12px;"><div class="action-group-title">${label}</div><div class="action-acc-list">`;
    all.forEach(a => {
      const avail = isActionAvailable(a);
      const granted = avail && isGrantedAction(a);
      const opacity = avail ? '' : 'opacity:0.5;';
      const costIcon = getActionCostIcon(a.cost);
      const traitsHtml = (a.traits||[]).map(t => typeof traitTag==='function' ? traitTag(t) : `<span class="tag">${t}</span>`).join('');
      let reqHtml = '';
      if (!avail) {
        if (a.req_feat) reqHtml = `<div class="action-req">재주 필요: ${a.req_feat_name || a.req_feat}</div>`;
        else if (a.req_heritage) reqHtml = `<div class="action-req">유산 필요</div>`;
        else if (a.req_skill && a.req_rank > 0) {
          const rankNames = {2:'숙련',4:'전문가',6:'달인',8:'전설'};
          const sk = SKILLS.find(s=>s.id===a.req_skill);
          reqHtml = `<div class="action-req">${sk?sk.name:a.req_skill} ${rankNames[a.req_rank]||''} 필요</div>`;
        }
      }
      const sourceHtml = granted ? `<div style="font-size:9px;color:var(--accent);margin-top:4px;">${a._grantedBySub ? (a._grantedBySub + ' 부여') : a.req_heritage ? '유산 부여' : a.req_feat ? '재주: '+(a.req_feat_name || a.req_feat) : ''}</div>` : '';
      // 주문·클래스특성과 동일한 접이식 카드(cfb 아코디언): 헤더=비용+아이콘+이름+펼침 화살표, 본문=특성+전체 설명.
      const descFull = (s=>typeof resolveDescRefs==='function'?resolveDescRefs(s):s)(_stripTraitLine(a._fvttDesc || a.summary || ''));
      const iconHtml = (a.cat==='feat' && typeof iconImg==='function') ? iconImg('feat', a, 'cfb-ic') : '';
      const iconWrap = iconHtml ? `<span class="cfb-icon">${iconHtml}</span>` : '';
      const body = `${traitsHtml ? `<div class="action-traits">${traitsHtml}</div>` : ''}`
        + `<div class="cfb-desc">${descFull || '<span style="color:var(--text2);">상세 설명이 없습니다.</span>'}</div>`
        + `${sourceHtml}${reqHtml}`;
      // 행동 카드는 기본 펼침(cfb-open) — 클릭으로 접을 수 있음(주문·클래스특성은 기본 접힘 유지).
      html += `<div class="cfb-card action-acc${granted ? ' action-acc-granted' : ''}" style="${opacity}">
        <div class="cfb-head cfb-clickable cfb-head-open" onclick="_toggleClassFeatInline(this)">
          <span class="action-cost action-acc-cost">${costIcon}</span>
          ${iconWrap}
          <span class="cfb-name">${a.name_ko} <span class="cfb-en">${a.name_en}</span></span>
          <span class="cfb-chev">▾</span>
        </div>
        <div class="cfb-body cfb-open">${body}</div>
      </div>`;
    });
    html += `</div></div>`;
  });

  if (!html) html = '<div style="color:var(--text2);padding:16px;">현재 사용 가능한 행동이 없습니다.</div>';
  container.innerHTML = html;
}

