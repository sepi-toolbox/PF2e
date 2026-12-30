// ══════════════════════════════════════════════════════════════
// cs_dice.js — PF2e 캐릭터 시트 주사위 시스템 (독립 모듈)
// 기존 사이트 기능에 영향 없음. 완전 자체 namespace.
// ══════════════════════════════════════════════════════════════

const DiceRoller = (() => {
  'use strict';
  // 직접 입력한 지식 이름도 굴림과 기록에 표시한다.
  const labelText = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // ── 상수 ──
  const DICE_TYPES = [4, 6, 8, 10, 12, 20, 100];
  const DICE_COLORS = {4:'#e74c3c',6:'#e67e22',8:'#f1c40f',10:'#2ecc71',12:'#3498db',20:'#9b59b6',100:'#95a5a6'};
  const MAX_LOG = 50;
  const TOAST_DURATION = 4000;
  const MAX_TOAST = 8;       // 연달아 굴려도 결과 창은 이만큼만 쌓는다
  const MAX_FLAT = 3;        // 평면 주사위로 한꺼번에 보여 줄 굴림 수

  // ── 상태 ──
  let pool = [];          // 현재 풀에 담긴 주사위 [{sides, count}]
  let rollLog = [];       // 굴림 기록
  let trayOpen = false;
  let logOpen = false;
  let _rollCallback = null; // 세션 주사위 공유용 콜백

  // ── 유틸 ──
  function roll(sides) { return Math.floor(Math.random() * sides) + 1; }
  function fmtMod(n) { return n >= 0 ? '+' + n : '' + n; }

  // ── 풀 관리 ──
  function addToPool(sides) {
    const existing = pool.find(d => d.sides === sides);
    if (existing) existing.count++;
    else pool.push({sides, count: 1});
    renderTray();
  }

  function removeFromPool(sides) {
    const idx = pool.findIndex(d => d.sides === sides);
    if (idx < 0) return;
    pool[idx].count--;
    if (pool[idx].count <= 0) pool.splice(idx, 1);
    renderTray();
  }

  function clearPool() {
    pool = [];
    renderTray();
  }

  // ── 핵심 굴림 ──
  function _rollLocalDice(poolCopy) {
    const results = [];
    poolCopy.forEach(d => { for (let i = 0; i < d.count; i++) results.push({ sides: d.sides, value: roll(d.sides) }); });
    return results;
  }
  function _buildEntry(label, mod, results, detail) {
    let total = 0; results.forEach(r => total += r.value); total += mod;
    const entry = {
      label: label || poolLabel(),
      dice: results, modifier: mod, total, detail: detail || '', time: new Date(),
      isNat20: results.length === 1 && results[0].sides === 20 && results[0].value === 20,
      isNat1: results.length === 1 && results[0].sides === 20 && results[0].value === 1,
    };
    rollLog.unshift(entry);
    if (rollLog.length > MAX_LOG) rollLog.pop();
    return entry;
  }
  function _emitEntry(entry, animate) {
    if (animate) showRollAnimation(entry, () => showToast(entry));
    else showToast(entry);
    if (_rollCallback) try { _rollCallback(entry); } catch(e) { console.warn('[DiceRoller] onRoll error', e); }
    if (logOpen) renderLog();
  }

  // 3D 주사위를 던지고 멈춘 눈으로 결과를 만든다. 3D로 굴릴 수 없으면 평면 주사위로 보여 준다.
  function _throw(dice, build) {
    const flat = why => {
      if (why) console.warn('[DiceRoller] 평면 주사위로 굴림:', why);
      _emitEntry(build(_rollLocalDice(dice)), true);
    };
    if (!window.PFDice || !window.PFDice.available()) return flat();
    window.PFDice.roll(dice.map(d => ({ qty: d.count, sides: d.sides }))).then(res => _emitEntry(build(res), false), flat);
  }

  function rollPool(label, modifier) {
    if (pool.length === 0 && modifier === undefined) return;
    const mod = modifier || 0;
    label = label || poolLabel();
    const poolCopy = pool.map(d => ({ sides: d.sides, count: d.count }));
    clearPool();

    // 고정 수치만 있으면 굴릴 주사위가 없다.
    if (!poolCopy.length) { _emitEntry(_buildEntry(label, mod, []), false); return; }
    _throw(poolCopy, res => _buildEntry(label, mod, res));
  }

  function rollQuick(sides, count, modifier, label) {
    pool = [{sides, count: count || 1}];
    return rollPool(label, modifier);
  }

  function rollCheck(modifier, label) {
    pool = [{sides: 20, count: 1}];
    return rollPool(label, modifier);
  }

  // 유리/불리 굴림 — 2d20 중 높은(유리)/낮은(불리) 값 채택 (합이 아니라 max/min)
  function _buildAdvEntry(isDis, r1, r2) {
    const best = isDis ? Math.min(r1, r2) : Math.max(r1, r2);
    const entry = {
      label: isDis ? '불리 (2d20↓)' : '유리 (2d20↑)',
      dice: [{sides:20,value:r1},{sides:20,value:r2}],
      modifier: 0, total: best, time: new Date(),
      isNat20: best === 20, isNat1: best === 1,
    };
    rollLog.unshift(entry); if (rollLog.length > MAX_LOG) rollLog.pop();
    return entry;
  }
  function rollAdvDis(isDis) {
    _throw([{ sides: 20, count: 2 }], res => _buildAdvEntry(isDis, res[0].value, res[1].value));
  }

  // 피해식 → 항목들. "2d8+4 참격 + 1d6 화염 +1 냉기 + 1d6 지속 출혈" → 종류마다 주사위와 수정치를 모은다.
  // 종류를 적지 않은 항은 바로 뒤 항의 종류를 따른다("2d8+4 참격"의 2d8). 지속 피해는 맞은 자리에서 받지 않으므로 따로 둔다.
  function parseDamage(str) {
    const terms = [], re = /([+-]?)\s*(?:(\d*)d(\d+)|(\d+))\s*([가-힣A-Za-z]+(?: [가-힣A-Za-z]+)*)?/g; let m;
    while ((m = re.exec(String(str || '')))) terms.push({ neg: m[1] === '-', count: m[3] ? parseInt(m[2] || 1) : 0, sides: parseInt(m[3]) || 0, flat: m[4] ? parseInt(m[4]) : 0, type: m[5] || '' });
    for (let i = terms.length - 2; i >= 0; i--) if (!terms[i].type) terms[i].type = terms[i + 1].type;
    const parts = [];
    terms.forEach(t => {
      let p = parts.find(x => x.type === t.type);
      if (!p) parts.push(p = { type: t.type, dice: [], flat: 0, later: /^(지속|persistent)/.test(t.type) });
      if (t.count) p.dice.push({ sides: t.sides, count: t.count }); else p.flat += t.neg ? -t.flat : t.flat;
    });
    return parts.filter(p => p.dice.length || p.flat);
  }
  const partText = p => (p.dice.map(d => d.count + 'd' + d.sides).join('+') + (p.flat ? (p.dice.length ? fmtMod(p.flat) : p.flat) : '')) + ' ' + p.type;

  // 피해 굴림 — 식에 적힌 피해를 모두 굴려 더하고, 종류가 여럿이면 종류별 값도 보여 준다(저항과 약점은 종류마다 따로 셈한다)
  function rollDamage(dmgStr, label, extraMod) {
    const parts = parseDamage(dmgStr); if (!parts.length) return;
    const now = parts.filter(p => !p.later), later = parts.filter(p => p.later);
    if (now.length) now[0].flat += extraMod || 0;
    const dice = now.flatMap(p => p.dice), mod = now.reduce((n, p) => n + p.flat, 0);
    const build = res => {
      const left = res.slice(), by = now.map(p => { let n = p.flat; p.dice.forEach(d => { for (let i = 0; i < d.count; i++) n += left.splice(left.findIndex(r => r.sides === d.sides), 1)[0].value; }); return p.type + ' ' + n; });
      return _buildEntry(label || dmgStr, mod, res, [now.length > 1 ? by.join(', ') : '', later.length ? '턴 끝에 ' + later.map(partText).join(', ') : ''].filter(Boolean).join('. '));
    };
    if (!dice.length) { _emitEntry(build([]), false); return; }
    _throw(dice, build);
  }

  // 전체 피해식 굴림 — 여러 주사위 그룹 + 상수 합산 ("2d8+6+2d6", "1d8+4", "3d6" 등)
  function rollFormula(formula, label, extraMod) {
    formula = String(formula || '');
    const groups = [];
    const dre = /(\d+)\s*[dD]\s*(\d+)/g; let m;
    while ((m = dre.exec(formula))) groups.push({ sides: parseInt(m[2]) || 6, count: parseInt(m[1]) || 1 });
    let flat = (extraMod || 0);
    const rest = formula.replace(/(\d+)\s*[dD]\s*(\d+)/g, ' ');   // 주사위 항 제거 → 남은 상수만 합산
    const fre = /[+-]?\s*\d+/g;
    while ((m = fre.exec(rest))) { const n = parseInt(m[0].replace(/\s/g, ''), 10); if (!isNaN(n)) flat += n; }
    if (!groups.length && !flat) return;
    pool = groups;                              // 그룹이 비면 상수만(rollPool가 modifier로 처리)
    return rollPool(label || formula, flat);
  }

  // ══ 활성 보너스 굴림 모달 (v530~) ══
  // 굴림 진입점에서 호출 — 사용자가 type별 1개씩 보너스 선택 + 임시 보너스 입력
  function openBonusRollModal(opts) {
    // opts: {category, label, onConfirm: (extraMod, picks, custom) => void}
    const pool = state._fb?.bonuses || [];
    const matched = pool.filter(b => b.category === opts.category);
    const TYPE_LABEL = {circumstance:'상황 보너스 (Circumstance)', status:'상태 보너스 (Status)', item:'아이템 보너스 (Item)', '':'기타'};
    const TYPES = ['circumstance', 'status', 'item', ''];
    const grouped = {};
    for (const t of TYPES) grouped[t] = matched.filter(b => (b.bonus_type || '') === t);

    const overlay = document.createElement('div');
    overlay.className = 'bonus-roll-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:10001;display:flex;align-items:center;justify-content:center';

    let bodyHtml = '';
    for (const t of TYPES) {
      const group = grouped[t];
      if (!group.length && t === '') continue;  // untyped 빈 그룹은 표시 안 함 (circumstance/status/item은 빈 상태도 표시)
      bodyHtml += `<div style="margin-bottom:10px"><div style="color:var(--gold);font-size:11px;margin-bottom:4px;font-weight:600">${TYPE_LABEL[t] || t}</div>`;
      bodyHtml += `<label style="display:flex;align-items:center;gap:6px;padding:3px 0;cursor:pointer"><input type="radio" name="brm-${t}" value="" checked> <span style="color:#888;font-size:12px">미선택</span></label>`;
      group.forEach((b, i) => {
        const cond = b.condition ? ` <span style="color:#888;font-size:11px">(조건: ${b.condition})</span>` : '';
        const sign = (typeof b.value === 'number' && b.value < 0) ? '' : '+';
        bodyHtml += `<label style="display:flex;align-items:center;gap:6px;padding:3px 0;cursor:pointer"><input type="radio" name="brm-${t}" value="${i}"> <span style="font-size:12px"><strong>${sign}${b.value}</strong> <em style="color:#bbb">${b.source||''}</em>${cond}</span></label>`;
      });
      if (!group.length) bodyHtml += `<div style="color:#666;font-size:11px;padding:2px 0 2px 22px">(없음)</div>`;
      bodyHtml += `</div>`;
    }

    const card = document.createElement('div');
    card.style.cssText = 'background:var(--bg2);border:1px solid var(--gold);border-radius:8px;width:90vw;max-width:420px;max-height:85vh;display:flex;flex-direction:column;color:var(--text)';
    card.innerHTML = `
      <div style="padding:12px 16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
        <h3 style="margin:0;color:var(--gold);font-size:14px">${labelText(opts.label)}</h3>
        <button id="brm-x" style="background:none;border:none;color:var(--text2);font-size:20px;cursor:pointer;padding:0 4px">×</button>
      </div>
      <div style="padding:12px 16px;overflow-y:auto;flex:1">
        ${bodyHtml}
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border)">
          <div style="color:var(--gold);font-size:11px;margin-bottom:6px;font-weight:600">임시 보너스 (세션용, untyped)</div>
          <div style="display:flex;align-items:center;gap:8px;justify-content:center">
            <button id="brm-minus" style="width:36px;height:36px;background:var(--bg3);border:1px solid var(--border2);border-radius:4px;color:var(--text);font-size:18px;cursor:pointer">−</button>
            <input id="brm-extra" type="number" value="0" style="width:70px;text-align:center;background:var(--bg3);border:1px solid var(--border2);border-radius:4px;color:var(--text);padding:7px;font-size:14px">
            <button id="brm-plus" style="width:36px;height:36px;background:var(--bg3);border:1px solid var(--border2);border-radius:4px;color:var(--text);font-size:18px;cursor:pointer">+</button>
          </div>
        </div>
      </div>
      <div style="padding:10px 16px;border-top:1px solid var(--border);display:flex;gap:8px;justify-content:flex-end">
        <button id="brm-cancel" style="padding:8px 16px;background:var(--bg3);border:1px solid var(--border2);border-radius:4px;color:var(--text);cursor:pointer">취소</button>
        <button id="brm-roll" style="padding:8px 16px;background:var(--gold);border:none;border-radius:4px;color:#000;font-weight:600;cursor:pointer"><pf-icon name=die></pf-icon> 굴리기</button>
      </div>
    `;
    overlay.appendChild(card);
    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    card.querySelector('#brm-x').onclick = close;
    card.querySelector('#brm-cancel').onclick = close;
    overlay.onclick = e => { if (e.target === overlay) close(); };
    card.querySelector('#brm-minus').onclick = () => {
      const inp = card.querySelector('#brm-extra');
      inp.value = (parseInt(inp.value) || 0) - 1;
    };
    card.querySelector('#brm-plus').onclick = () => {
      const inp = card.querySelector('#brm-extra');
      inp.value = (parseInt(inp.value) || 0) + 1;
    };
    card.querySelector('#brm-roll').onclick = () => {
      let total = 0;
      const picks = [];
      const lv = (typeof getLevel === 'function') ? getLevel() : 1;
      for (const t of TYPES) {
        const sel = card.querySelector(`input[name="brm-${t}"]:checked`);
        if (sel && sel.value !== '') {
          const b = grouped[t][parseInt(sel.value)];
          const v = (b.value === 'level') ? lv : (typeof b.value === 'number' ? b.value : parseInt(b.value)||0);
          total += v;
          picks.push(b);
        }
      }
      const extra = parseInt(card.querySelector('#brm-extra').value) || 0;
      total += extra;
      close();
      opts.onConfirm(total, picks, extra);
    };
  }

  function poolLabel() {
    const parts = pool.map(d => d.count + 'd' + d.sides);
    return parts.join(' + ') || 'd20';
  }

  // ── 토스트 위젯 ──
  function showToast(entry) {
    const container = getToastContainer();
    const toast = document.createElement('div');
    toast.className = 'dice-toast' + (entry.isNat20 ? ' nat20' : '') + (entry.isNat1 ? ' nat1' : '');

    const diceStr = entry.dice.map(d => {
      const cls = d.value === d.sides ? 'dice-max' : d.value === 1 ? 'dice-min' : '';
      return `<span class="dice-result-chip ${cls}" style="background:${DICE_COLORS[d.sides]||'#666'}">d${d.sides}:${d.value}</span>`;
    }).join(' ');

    const modStr = entry.modifier ? ` ${fmtMod(entry.modifier)}` : '';

    toast.innerHTML = `
      <div class="dice-toast-header">
        <span class="dice-toast-label">${labelText(entry.label)}</span>
        <span class="dice-toast-total">${entry.total}</span>
      </div>
      <div class="dice-toast-detail">${diceStr}${modStr}</div>${entry.detail ? `<div class="dice-toast-types">${labelText(entry.detail)}</div>` : ''}
    `;

    container.prepend(toast);
    while (container.children.length > MAX_TOAST) container.lastElementChild.remove();
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      toast.classList.add('hide');
      setTimeout(() => toast.remove(), 400);
    }, TOAST_DURATION);
  }

  function getToastContainer() {
    let el = document.getElementById('dice-toast-container');
    if (!el) {
      el = document.createElement('div');
      el.id = 'dice-toast-container';
      document.body.appendChild(el);
    }
    return el;
  }

  // ── 평면 주사위 애니메이션 ── 굴림마다 한 줄씩 쌓이고 저마다 사라진다
  function showRollAnimation(entry, callback) {
    let overlay = document.getElementById('dice-anim-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'dice-anim-overlay';
      document.body.appendChild(overlay);
    }
    const dice = entry.dice.slice(0, 8).map((d, i) => `<div class="dice-3d" style="--color:${DICE_COLORS[d.sides] || '#666'};animation-delay:${(i * 0.07).toFixed(2)}s">
        <div class="dice-3d-face">${d.value}</div><div class="dice-3d-label">d${d.sides}</div></div>`).join('');
    const modStr = entry.modifier ? ` (${fmtMod(entry.modifier)})` : '';
    const row = document.createElement('div');
    row.className = 'dice-anim-roll';
    row.innerHTML = `${dice}<div class="dice-anim-total${entry.isNat20 ? ' nat20' : ''}${entry.isNat1 ? ' nat1' : ''}"><span class="dice-anim-total-num">${entry.total}</span><span class="dice-anim-total-label">${labelText(entry.label)}${modStr}</span></div>`;
    overlay.appendChild(row);
    while (overlay.children.length > MAX_FLAT) overlay.firstElementChild.remove();
    overlay.classList.add('active');
    setTimeout(() => {
      row.remove();
      if (!overlay.children.length) overlay.classList.remove('active');
      callback();
    }, 1200);
  }

  // ── 주사위 트레이 UI ──
  function toggleTray() {
    trayOpen = !trayOpen;
    const tray = document.getElementById('dice-tray');
    tray.classList.toggle('open', trayOpen);
    const fab = document.getElementById('dice-fab');
    fab.setAttribute('aria-expanded', String(trayOpen));
    if (trayOpen) {
      renderTray();
      tray.scrollTop = 0;
      tray.querySelector('.dice-tray-close').focus({preventScroll:true});
    } else if (tray.contains(document.activeElement) || document.activeElement === document.body) {
      fab.focus({preventScroll:true});
    }
  }

  function renderTray() {
    const body = document.getElementById('dice-tray-body');
    if (!body) return;

    // 주사위 버튼들
    let html = '<div class="dice-buttons">';
    DICE_TYPES.forEach(sides => {
      const inPool = pool.find(d => d.sides === sides);
      const count = inPool ? inPool.count : 0;
      html += `
        <div class="dice-btn-wrap">
          <button class="dice-btn ${count > 0 ? 'active' : ''}" style="--dice-color:${DICE_COLORS[sides]}"
                  onclick="DiceRoller.addToPool(${sides})">
            <svg class="dice-icon" viewBox="0 0 40 40">${getDiceSVG(sides)}</svg>
            <span class="dice-btn-label">d${sides}</span>
          </button>
          ${count > 0 ? `<span class="dice-count" onclick="DiceRoller.removeFromPool(${sides})">${count}</span>` : ''}
        </div>`;
    });
    html += '</div>';

    // 현재 풀 표시 + 굴리기
    if (pool.length > 0) {
      html += `<div class="dice-pool-info">
        <span class="dice-pool-label">${poolLabel()}</span>
        <button class="dice-roll-btn" onclick="DiceRoller.rollPool()"><pf-icon name=die></pf-icon> 굴리기!</button>
        <button class="dice-clear-btn" onclick="DiceRoller.clearPool()">×</button>
      </div>`;
    }

    // 빠른 굴리기
    html += `<div class="dice-quick">
      <button class="dice-quick-btn" onclick="DiceRoller.rollAdvDis(false)" style="font-size:10px">유리 2d20↑</button>
      <button class="dice-quick-btn" onclick="DiceRoller.rollAdvDis(true)" style="font-size:10px">불리 2d20↓</button>
      <button class="dice-quick-btn dice-log-toggle ${logOpen?'active':''}" onclick="DiceRoller.toggleLog()"><pf-icon name=scroll></pf-icon> 기록</button>
    </div>`;

    body.innerHTML = html;
  }

  // ── 로그 패널 ──
  function toggleLog() {
    logOpen = !logOpen;
    let panel = document.getElementById('dice-log-panel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'dice-log-panel';
      document.getElementById('dice-tray')?.appendChild(panel);
    }
    panel.classList.toggle('open', logOpen);
    if (logOpen) renderLog();
    renderTray();
  }

  function renderLog() {
    const panel = document.getElementById('dice-log-panel');
    if (!panel) return;
    if (rollLog.length === 0) {
      panel.innerHTML = '<div class="dice-log-empty">아직 굴림 기록이 없습니다.</div>';
      return;
    }
    let html = '<div class="dice-log-header"><span>굴림 기록</span><button class="dice-log-clear" onclick="DiceRoller.clearLog()">전체 삭제</button></div>';
    html += '<div class="dice-log-list">';
    rollLog.forEach((e, i) => {
      const timeStr = e.time.toLocaleTimeString('ko-KR', {hour:'2-digit',minute:'2-digit',second:'2-digit'});
      const diceStr = e.dice.map(d => `d${d.sides}:${d.value}`).join(', ');
      const modStr = e.modifier ? ` ${fmtMod(e.modifier)}` : '';
      const cls = e.isNat20 ? 'nat20' : e.isNat1 ? 'nat1' : '';
      const whoStr = e.who ? `<span class="dice-log-who">${e.who}</span> ` : '';
      html += `<div class="dice-log-entry ${cls}${e._remote ? ' remote' : ''}">
        <div class="dice-log-top"><span class="dice-log-label">${whoStr}${labelText(e.label)}</span><span class="dice-log-total">${e.total}</span></div>
        <div class="dice-log-bottom"><span class="dice-log-detail">[${diceStr}]${modStr}${e.detail ? '<br>' + labelText(e.detail) : ''}</span><span class="dice-log-time">${timeStr}</span></div>
      </div>`;
    });
    html += '</div>';
    panel.innerHTML = html;
  }

  function clearLog() {
    rollLog = [];
    renderLog();
  }

  // ── 주사위 SVG ──
  function getDiceSVG(sides) {
    switch(sides) {
      case 4: return '<polygon points="20,4 36,34 4,34" fill="none" stroke="currentColor" stroke-width="2"/><text x="20" y="28" text-anchor="middle" font-size="12" fill="currentColor">4</text>';
      case 6: return '<rect x="6" y="6" width="28" height="28" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><text x="20" y="25" text-anchor="middle" font-size="12" fill="currentColor">6</text>';
      case 8: return '<polygon points="20,2 38,20 20,38 2,20" fill="none" stroke="currentColor" stroke-width="2"/><text x="20" y="25" text-anchor="middle" font-size="12" fill="currentColor">8</text>';
      case 10: return '<polygon points="20,2 36,14 36,30 20,38 4,30 4,14" fill="none" stroke="currentColor" stroke-width="2"/><text x="20" y="25" text-anchor="middle" font-size="11" fill="currentColor">10</text>';
      case 12: return '<polygon points="20,2 34,10 38,26 28,38 12,38 2,26 6,10" fill="none" stroke="currentColor" stroke-width="2"/><text x="20" y="25" text-anchor="middle" font-size="11" fill="currentColor">12</text>';
      case 20: return '<polygon points="20,2 36,12 36,28 20,38 4,28 4,12" fill="none" stroke="currentColor" stroke-width="2"/><text x="20" y="25" text-anchor="middle" font-size="11" fill="currentColor">20</text>';
      case 100: return '<circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" stroke-width="2"/><text x="20" y="25" text-anchor="middle" font-size="9" fill="currentColor">100</text>';
      default: return '<circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" stroke-width="2"/>';
    }
  }

  // ── 판정 연결 (무기/내성/기술/지각) ──
  function initCheckBindings() {
    // 무기 명중: 이벤트 위임 (weapon-list 컨테이너)
    document.addEventListener('click', (e) => {
      // 작은 주사위는 바로 판정하고 나머지 영역은 기존 숙련 정보 창으로 연결한다.
      const quick = e.target.closest('.quick-check');
      if (quick) {
        const row = quick.closest('.pbr');
        const mod = parseInt(row.querySelector('.stat-val,.skill-total').textContent, 10);
        const label = row.querySelector('.skill-name,.stat-label').firstChild.textContent.trim();
        if (Number.isFinite(mod)) rollCheck(mod, label);
        return;
      }
      // 명중 stat-val 클릭
      const statEl = e.target.closest('.weapon-stat');
      if (statEl) {
        const label = statEl.querySelector('.stat-label')?.textContent || '';
        const card = statEl.closest('.weapon-card');
        const nameEl = card?.querySelector('.weapon-card-name');
        const wpName = nameEl?.textContent?.replace('파손된 ', '').replace(/\s+/g, ' ').split('[')[0].trim() || '무기';

        if (label.includes('명중')) {
          e.stopPropagation();
          const valEl = statEl.querySelector('.stat-val');
          if (!valEl) return;
          const mod = parseInt(valEl.textContent) || 0;
          openBonusRollModal({
            category: 'hit',
            label: wpName + ' 명중',
            onConfirm: extra => rollCheck(mod + extra, wpName + ' 명중'),
          });
          return;
        }
        if (label.includes('피해') && statEl.classList.contains('weapon-stat-dmg')) {
          e.stopPropagation();
          const dmgStr = statEl.dataset.dmg || '';
          if (dmgStr && dmgStr !== '—') {
            openBonusRollModal({
              category: 'damage',
              label: wpName + ' 피해',
              onConfirm: extra => rollDamage(dmgStr, wpName + ' 피해', extra),
            });
          }
          return;
        }
      }

      // 입력 필드(지식 이름 등) 클릭은 팝업 대상에서 제외 — 타이핑 방해 방지
      const _isFormEl = e.target.closest('input,textarea');

      // 내성/지각/클래스 난이도 — 행(.stat-row) 전체 클릭 → 숙련 정보 팝업
      //   (숫자뿐 아니라 라벨·등급 어디를 눌러도 열림. 해당 val 요소를 가진 행만 대상)
      if (!_isFormEl) {
        const statRow = e.target.closest('.stat-row');
        if (statRow) {
          const v = statRow.querySelector('#val-fort,#val-ref,#val-will,#val-perc,#mobile-perception,#val-classdc');
          if (v && typeof openProfInfo === 'function') {
            const map = { 'val-fort': ['save', 'fort'], 'val-ref': ['save', 'ref'], 'val-will': ['save', 'will'],
                          'val-perc': ['perc', 'perc'], 'mobile-perception': ['perc','perc'], 'val-classdc': ['classdc', 'classdc'] };
            const [kind, sid] = map[v.id];
            openProfInfo(kind, sid);
            return;
          }
        }

        // 기술 — 행(.skill-row) 전체 클릭 → 숙련 정보 팝업
        const skillRow = e.target.closest('.skill-row');
        if (skillRow) {
          const sv = skillRow.querySelector('.skill-total');
          const sid = sv && (sv.id || '').replace('sk-val-', '');
          if (sid && typeof openProfInfo === 'function') { openProfInfo('skill', sid); return; }
        }
      }

      // 우선권 보너스 클릭 — 지각에 보너스를 더해 굴린다
      if (e.target.closest('#initiative-roll, #val-init')) {
        const el = document.getElementById('val-init');
        const mod = parseInt(el.dataset.total) || 0;      // 지각 + 우선권 보너스(줄에는 보너스만 보인다)
        openBonusRollModal({
          category: 'initiative',
          label: '우선권 (지각)',
          onConfirm: extra => rollCheck(mod + extra, '우선권 (지각)'),
        });
        return;
      }
    });
  }

  // ── 초기화 ──
  function init() {
    // FAB 버튼
    const fab = document.createElement('button');
    fab.id = 'dice-fab';
    fab.innerHTML = '<pf-icon name=die></pf-icon>';
    fab.type = 'button';
    fab.title = '주사위 굴리기';
    fab.setAttribute('aria-label',fab.title);
    fab.setAttribute('aria-controls','dice-tray');
    fab.setAttribute('aria-expanded','false');
    // 시트의 조작을 가릴 때는 버튼을 반대편으로 끌어 옮긴다.
    let startX = null;
    let moved = false;
    fab.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      startX = e.clientX;
      moved = false;
      fab.setPointerCapture(e.pointerId);
    };
    fab.onpointermove = e => {
      if (!e.isPrimary || startX === null || Math.abs(e.clientX - startX) < 10) return;
      moved = true;
      fab.classList.toggle('left', e.clientX < innerWidth / 2);
    };
    fab.onlostpointercapture = () => { startX = null; };
    fab.onclick = e => { if (!moved || !e.detail) toggleTray(); };
    document.body.appendChild(fab);

    // 트레이
    const tray = document.createElement('div');
    tray.id = 'dice-tray';
    tray.setAttribute('role','region');
    tray.setAttribute('aria-label','주사위');
    tray.innerHTML = `
      <div class="dice-tray-header">
        <span><pf-icon name=die></pf-icon> 주사위</span>
        <button type="button" class="dice-tray-close" aria-label="주사위 닫기" onclick="DiceRoller.toggleTray()">×</button>
      </div>
      <div id="dice-tray-body"></div>
      <div id="dice-log-panel"></div>
    `;
    document.body.appendChild(tray);
    document.addEventListener('pointerdown', e => {
      if (trayOpen && !tray.contains(e.target) && !fab.contains(e.target)) toggleTray();
    }, true);
    document.addEventListener('keydown', e => {
      if (trayOpen && e.key === 'Escape') toggleTray();
    });

    // 판정 바인딩
    initCheckBindings();
  }

  // DOM 로드 후 초기화
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ── 콜백 설정 ──
  function onRoll(cb) { _rollCallback = cb; }

  // ── 원격 주사위 토스트 (세션 공유용) ──
  function showRemoteToast(data) {
    const container = getToastContainer();
    const toast = document.createElement('div');
    toast.className = 'dice-toast dice-toast-remote' + (data.isNat20 ? ' nat20' : '') + (data.isNat1 ? ' nat1' : '');

    const diceStr = (data.dice || []).map(d => {
      const cls = d.value === d.sides ? 'dice-max' : d.value === 1 ? 'dice-min' : '';
      return `<span class="dice-result-chip ${cls}" style="background:${DICE_COLORS[d.sides]||'#666'}">d${d.sides}:${d.value}</span>`;
    }).join(' ');

    const modStr = data.modifier ? ` ${fmtMod(data.modifier)}` : '';

    toast.innerHTML = `
      <div class="dice-toast-who"><pf-icon name=die></pf-icon> ${data.characterName || '???'}</div>
      <div class="dice-toast-header">
        <span class="dice-toast-label">${labelText(data.label || '')}</span>
        <span class="dice-toast-total">${data.total}</span>
      </div>
      <div class="dice-toast-detail">${diceStr}${modStr}</div>${data.detail ? `<div class="dice-toast-types">${labelText(data.detail)}</div>` : ''}
    `;

    container.prepend(toast);
    while (container.children.length > MAX_TOAST) container.lastElementChild.remove();
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      toast.classList.add('hide');
      setTimeout(() => toast.remove(), 400);
    }, 5000);

    // 굴림 기록에도 남김 (누가 + 무엇을 위해) — 같은 세션 플레이어 전원 공유
    rollLog.unshift({
      label: data.label || '', dice: data.dice || [], modifier: data.modifier || 0,
      total: data.total, detail: data.detail || '', time: new Date(),
      isNat20: !!data.isNat20, isNat1: !!data.isNat1,
      who: data.characterName || '???', _remote: true,
    });
    if (rollLog.length > MAX_LOG) rollLog.pop();
    if (logOpen) renderLog();
  }

  // 숙련 정보 팝업의 "굴림" 버튼 진입점 — 상황 보너스 모달 경유(기존 스탯 굴림과 동일 흐름).
  function statRoll(category, label, mod) {
    openBonusRollModal({ category, label, onConfirm: extra => rollCheck((mod || 0) + extra, label) });
  }

  // ── Public API ──
  return {
    addToPool, removeFromPool, clearPool,
    rollPool, rollQuick, rollCheck, rollDamage, parseDamage, rollFormula, rollAdvDis,
    toggleTray, toggleLog, clearLog,
    onRoll, showRemoteToast, statRoll,
  };
})();
