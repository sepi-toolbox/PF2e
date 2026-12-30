// Pathforge 공통 조작부. 아이콘은 앱이 지정한 이름으로만 그린다.
// 같은 24단위 도안을 시트의 SVG와 지도의 캔버스에서 공유한다.
window.PFUI = (() => {
  'use strict';
  const paths = {
    die: 'M12 1 22 7v10l-10 6L2 17V7ZM12 1v5L5 16h14L12 6 2 7l3 9-3 1m3-1 7 7 7-7 3 1m-3-1 3-9-10-1',
    sword: 'M8 14 18 4l4-2-2 5-10 10M6 12l6 6m-3-3-6 6m-1-2 3 3M4 2l6 6-2 2-6-6V2ZM14 16l6 6m-1 0 3-3M13 17l4-4',
    shield:'M12 2c3 2 6 3 9 3v6q0 6-9 11Q3 17 3 11V5c3 0 6-1 9-3Zm0 4v12m-5-9h10',
    pack:'M9 6V3h6v3M5 9q0-3 3-3h8q3 0 3 3v12H5ZM5 10l7 3 7-3M12 12v3M5 12H2v7h3m14-7h3v7h-3M8 18h8',
    book:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
    quill:'M3 22 18 7M7 18q0-7 5-12 4-4 10-4l-2 8-5 2h4q-3 5-12 6Zm-4 3h13',
    scroll:'M6 4h13a3 3 0 0 1 0 6h-1M4 17V6a2 2 0 0 1 4 0v1H4m14 0v11q0 3-3 3H5a3 3 0 0 1-3-3v-1h12q-1 4 2 4M8 10h6m-6 3h5',
    star:'M12 1l2.5 8.5L23 12l-8.5 2.5L12 23l-2.5-8.5L1 12l8.5-2.5ZM5 5l1 1m12 0 1-1M5 19l1-1m12 0 1 1',
    sun:'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M12 7l5 5-5 5-5-5Z',
    moon:'M19 17A9 9 0 0 1 8 3a9.5 9.5 0 1 0 11 14ZM17 3v6m-3-3h6',
    flame:'M12 22q-8-1-8-8 0-4 3-7l2 5Q13 8 11 2q7 3 7 11l2-3q3 10-8 12Zm0 0q-5-2 1-8 4 6-1 8Z',
    crown:'M3 6l5 5 4-8 4 8 5-5-2 11H5ZM5 20h14m-7-8v2',
    medal:'M12 2l3 2 3 1v4l1 3-4 2-3 2-3-2-4-2 1-3V5l3-1ZM8 14 5 22l5-2 2-4 2 4 5 2-3-8M9 9l2 2 4-4',
    branch:'M12 21V8M8 5l4-3 4 3-4 4ZM12 17C6 17 3 14 3 9q8 0 9 8Zm0 0q1-8 9-8 0 8-9 8ZM8 22l4-2 4 2',
    choice:'M12 22v-8L5 7m0 6V7h6m1 7 7-7m-6 0h6v6M10 4l2-2 2 2',
    action:'M14 2 4 14h7l-1 8 10-12h-7Z',
    tool:'M3 21l11-11M7 6l4-4 10 10-4 4ZM3 17l4 4',
    compass:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0ZM16 7l-2 7-6 3 2-7ZM12 1v3m0 16v3M1 12h3m16 0h3',
    settings:'M9 3l.5-1h5L15 5l3 1 2-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 9l2-4 2 1 3-1ZM16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0Z',
    check:'M4 12l5 5L20 6', close:'M5 5l14 14M19 5 5 19', plus:'M4 12h16M12 4v16', next:'M8 5l7 7-7 7',
    arrow:'M3 12h18m-7-7 7 7-7 7', back:'M21 12H3m7-7-7 7 7 7',
    filter:'M3 4h18l-7 9v7l-4-2v-5Z', sort:'M7 4v16m-4-4 4 4 4-4M13 5h8m-8 7h6m-6 7h4',
    menu:'M3 5h18M3 12h18M3 19h18', alert:'M12 2 1 21h22Zm0 7v5m0 3v.5',
    lock:'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
    save:'M3 3h14l4 4v14H3ZM7 3v6h9V3M7 21v-8h10v8',
    download:'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6',
    upload:'M12 15V2M7 7l5-5 5 5M3 15v6h18v-6',
    link:'M9 10l5-6a5 5 0 0 1 7 7l-4 4M7 9l-4 4a5 5 0 0 0 7 7l5-6M8 16l8-8',
    bin:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7',
    bug:'M7 9a5 5 0 1 1 10 0v7a5 5 0 1 1-10 0ZM7 10h10m-5 0v10M3 6l4 4M3 14h4m-4 6 4-4M21 6l-4 4m4 4h-4m4 6-4-4M7 2l2 3m8-3-2 3',
    person:'M16 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0ZM4 21v-3a8 5 0 0 1 16 0v3Z',
    paw:'M6 18c0-2 4-7 6-7s6 5 6 7c0 5-4 2-6 2s-6 3-6-2ZM2 10a1.8 2.5 0 1 0 3.6 0A1.8 2.5 0 1 0 2 10ZM7 6a1.8 3 0 1 0 3.6 0A1.8 3 0 1 0 7 6Zm6.5 0a1.8 3 0 1 0 3.6 0A1.8 3 0 1 0 13.5 6Zm5 4a1.8 2.5 0 1 0 3.6 0 1.8 2.5 0 1 0-3.6 0Z',
    heart:'M12 21 3 12C-2 4 8 0 12 7c4-7 14-3 9 5Z',
    drop:'M12 2Q5 11 5 15a7 7 0 0 0 14 0q0-4-7-13ZM9 15l2 3',
    eye:'M1 12Q12-2 23 12 12 26 1 12Zm15 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    music:'M9 18V5l11-3v13M9 8l11-3M9 18a3 2.5 0 1 0-6 0 3 2.5 0 1 0 6 0Zm11-3a3 2.5 0 1 0-6 0 3 2.5 0 1 0 6 0Z',
    map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6 3V5',
    pin:'M12 22S4 13 4 9a8 8 0 0 1 16 0c0 4-8 13-8 13Zm3-13a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    image:'M2 4h20v16H2ZM2 17l6-7 7 9m-2-3 4-5 5 6M14 8h1',
    fog:'M3 7h13M7 12h14M2 17h14M18 7h3M4 12H2',
    screen:'M2 4h20v13H2Zm10 13v4m-5 0h10',
    tree:'M12 2 6 10h3l-5 5h3l-4 4h18l-4-4h3l-5-5h3ZM12 19v3',
    trap:'M2 8l4 4 3-4 3 4 3-4 3 4 4-4-3 11H5ZM9 16h6',
    chest:'M3 9q0-5 5-5h8q5 0 5 5v11H3ZM3 11h7m4 0h7m-11-1h4v5h-4ZM7 5v14M17 5v14',
    cursor:'M4 2l16 10-7 1 4 7-3 2-4-8-5 5Z', cone:'M12 2 2 18q10 7 20 0Z',
    ruler:'M2 17 17 2l5 5L7 22Zm4-4 3 3m1-7 2 2m2-6 3 3',
    sync:'M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6m6 5a9 9 0 0 1-16 4l-2-3m0 6v-6h6'
  };
  // 두 면으로 나눈 문장. 크기가 작아도 외곽선 대신 실루엣으로 종류를 읽는다.
  const seals = {
    drop: ['M12 1C10 5 4 12 4 15a8 8 0 0 0 16 0c0-3-6-10-8-14Z','M8 12q-1 6 5 8-8 0-5-8Z'],
    chest: ['M2 10V8q0-5 5-5h10q5 0 5 5v2ZM2 12h20v9H2Z','M9 9h6v6H9ZM5 4h2v6H5Zm12 0h2v6h-2ZM5 12h2v9H5Zm12 0h2v9h-2Z'],
    sword: ['M2 2l5 1 10 10-4 4L3 7ZM10 18l8-8 2 2-8 8ZM15 18l3-3 5 5-3 3ZM2 20l5-5 3 3-5 5ZM2 12l2-2 8 8-2 2ZM13 8l5-5 5-1-1 5-5 5Z','M3 3l11 11 1-1-9-9Zm11 6 8-6-6 8Z'],
    shield: ['M12 1 22 5v6q-1 7-10 12Q3 18 2 11V5Z','M12 4v15q6-4 7-9V7ZM5 7l7-3v6H5Z'],
    pack: ['M8 5V2h8v3h3l2 4-2 3H5L3 9l2-4Zm2 0h4V4h-4ZM4 12l8 3 8-3v9q-8 3-16 0ZM1 13h2v7H1Zm20 0h2v7h-2Z','M5 7h14l-2 3H7Zm5 4h4v5h-4Z'],
    book: ['M1 4Q6 3 11 6v15Q6 18 1 19Zm22 0q-5-1-10 2v15q5-3 10-2Z','M3 6l6 2v8l-6-1Zm12 2 6-2v9l-6 1Z'],
    paw: ['M4 18q0-3 6-8 2-2 4 0 6 5 6 8c0 5-5 2-8 2s-8 3-8-2ZM1 9c0-4 4-3 5 1s-4 6-5-1ZM6 5c0-5 5-4 5 1S6 10 6 5Zm7 1c0-5 5-6 5-1s-5 6-5 1Zm5 4c1-4 5-5 5-1-1 7-6 5-5 1Z','M12 12l4 5-4-1-4 1Z'],
    person: ['M6 6 12 1l6 5-1 6-5 4-5-4ZM1 22l2-5 4-2 5 4 5-4 4 2 2 5Z','M12 4 9 7l1 4 2 2 3-5Z'],
    medal: ['M5 13 3 21l4-1 2 3 3-7 3 7 2-3 4 1-2-8ZM12 1l3 2 4 1 1 4-1 4-3 3-4 1-4-1-3-3-1-4 1-4 4-1Z','M12 3l1.6 3.5L17 8l-3.4 1.5L12 13l-1.6-3.5L7 8l3.4-1.5Z'],
    action: ['M16 1 3 14h8L8 23 22 9h-9Z','M14 6l-6 6h6l-2 5 6-6h-6Z'],
    branch: ['M12 1Q4 7 12 13q8-6 0-12ZM2 7q9 1 9 9-9 0-9-9Zm20 0q-9 1-9 9 9 0 9-9ZM2 15q7 0 10 4 3-4 10-4-1 6-9 6v2h-2v-2q-8 0-9-6Z','M12 4l2 4-2 3-2-3Z'],
    scroll: ['M3 2h17q3 0 2 6h-4v10H8v4H2q-2 0-1-6h4V6H1q-1-4 2-4ZM9 19h12q0 3-3 3H9Z','M8 6h7v2H8Zm0 4h6v2H8Zm0 4h4v1H8Z'],
    crown: ['M1 5l6 5 5-8 5 8 6-5-3 12H4ZM4 19h16v3H4Z','M12 8l3 5-3 2-3-2ZM4 10l3 3-2 1Zm16 0-3 3 2 1Z'],
    die: ['M12 1 22 7v11l-10 5-10-5V7Z','M12 7l5 9H7Zm0-4 6 4-6-2-6 2Zm-8 6 6-2-5 8Zm16 0-6-2 5 8ZM8 18h8l-4 3Z'],
    star: ['M12 0l3 8 8 4-8 3-3 9-3-9-8-3 8-4Z','M12 6l2 6-2 5-2-5Z'],
    alert: ['M12 1 24 22H0Z','M10.5 8h3l-.5 7h-2Zm0 9h3v3h-3Z'],
    moon: ['M15 1A11 11 0 1 0 23 16 10 10 0 0 1 15 1Z','M17 4l1.5 3.5L22 9l-3.5 1.5L17 14l-1.5-3.5L12 9l3.5-1.5Z'],
    sun: ['M12 0l3 5 6-2-2 6 5 3-5 3 2 6-6-2-3 5-3-5-6 2 2-6-5-3 5-3-2-6 6 2Z','M12 6l6 6-6 6-6-6Z'],
    settings: ['M9 1h6l1 4 4-1 3 5-3 3 3 3-3 5-4-1-1 4H9l-1-4-4 1-3-5 3-3-3-3 3-5 4 1Z','M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z'],
    compass: ['M12 0l3 8 8-1-5 6 4 8-10-4-10 4 4-8-5-6 8 1Z','M12 5v10l-6 3Z'],
    tool: ['M3 4 9 1l11 8 3 5-5 3-5-5-9 11-3-3 10-10Z','M6 4l3-1 9 6-4-1Z']
  };
  class ForgeIcon extends HTMLElement {
    static get observedAttributes() { return ['name']; }
    attributeChangedCallback() {
      if (this.isConnected) this.render();
    }
    connectedCallback() { if (!this.firstElementChild) this.render(); }
    render() {
      const name = this.getAttribute('name');
      if (!Object.hasOwn(paths, name)) return this.replaceChildren();
      this.setAttribute('aria-hidden','true');
      const seal = seals[name];
      if (seal) {
        this.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 24 24" fill="currentColor"><path d="${seal[0]}"/><path fill="var(--inlay,#e4c382)" d="${seal[1]}"/></svg>`;
        return;
      }
      this.innerHTML = '<svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + paths[name] + '"/></svg>';
    }
  }
  customElements.define('pf-icon', ForgeIcon);
  const icon = name => Object.hasOwn(paths, name) ? '<pf-icon name="' + name + '"></pf-icon>' : '';
  function iconNode(name) {
    const el = document.createElement('pf-icon');
    el.setAttribute('name', name);
    return el;
  }
  function drawIcon(ctx, name, x, y, size, color) {
    ctx.save();
    ctx.translate(x-size/2, y-size/2);
    ctx.scale(size/24,size/24);
    ctx.strokeStyle=color;
    ctx.lineCap=ctx.lineJoin='round';
    ctx.lineWidth=1.8;
    ctx.stroke(new Path2D(paths[name]));
    ctx.restore();
  }
  function button(label, handler, classes = 'btn') {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = classes;
    el.textContent = label;
    el.onclick = handler;
    return el;
  }
  function picker(footer, cancel, confirm) {
    const apply = button('확인',confirm,'pf-button btn btn-confirm picker-apply');
    apply.disabled = true;
    footer.replaceChildren(button('취소',cancel,'pf-button btn btn-cancel'),apply);
    return apply;
  }
  // 다른 창 위에 겹쳐 뜨는 작은 창. 모양은 _openFormModal(cs_modal.js)과 같다. Esc 순서는 cs_modal.js 가 정한다.
  // o = {id, cls, title(HTML), html, close, buttons:[[이름, 할 일, 주 버튼인가]]}
  function overlay(o) {
    const el = document.createElement('div');
    el.id = o.id;
    el.className = 'modal-overlay pf-form ' + (o.cls || '');
    el.innerHTML = `<div class="modal" role="dialog"><div class="modal-header"><h2>${o.title}</h2></div><div class="modal-body">${o.html}</div><div class="modal-footer"></div></div>`;
    const x = button('', o.close, 'modal-close');
    x.append(iconNode('close'));
    x.setAttribute('aria-label', '닫기');
    el.querySelector('.modal-header').append(x);
    el.querySelector('.modal-footer').append(...o.buttons.map(([label, run, main]) => button(label, run, 'pf-button btn ' + (main ? 'btn-confirm' : 'btn-cancel'))));
    el.onclick = e => { if (e.target === el) o.close(); };
    document.body.append(el);
    return el;
  }
  // 저장본의 이름을 태그의 속성에 넣을 때(attr), 단추의 코드 onclick="f('…')" 안에 넣을 때(arg) 쓴다.
  // 따옴표나 꺾쇠가 든 이름이 속성과 코드를 깨고 새어 나가지 않게 한다.
  const attr = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const arg = s => attr(String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' '));
  // 브라우저의 confirm 대신 쓰는 확인 창. 답을 약속으로 돌려준다: 확인이면 true, 취소, 바깥 누르기, Esc 는 false.
  // 모든 페이지에서 쓰도록 작은 창 부품(pf-veil, pf-dialog: sheet-components.css)으로 만든다.
  // o = {title, text(글자 그대로, 줄바꿈은 \n), ok(주 단추 이름), danger(지우는 일), only(단추를 하나만)}
  function confirmBox(o) {
    return new Promise(done => {
      const old = document.getElementById('pf-confirm'); if (old) old._end(false);   // 한 번에 하나만 띄운다
      const back = document.activeElement, el = document.createElement('div');
      const end = v => { document.removeEventListener('keydown', key, true); el.remove(); if (back && back.isConnected) back.focus({ preventScroll: true }); done(v); };
      el._end = end;
      const key = e => { if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); e.stopImmediatePropagation(); end(false); } };
      el.id = 'pf-confirm'; el.className = 'pf-veil';
      el.innerHTML = '<div class="pf-dialog" role="alertdialog" aria-modal="true" aria-labelledby="pf-confirm-title"><h3 class="pf-band" id="pf-confirm-title"></h3><div class="pf-dialog-body"><p class="pf-ask"></p></div><div class="pf-dialog-foot"></div></div>';
      el.querySelector('.pf-band').textContent = o.title || '확인';
      el.querySelector('.pf-ask').textContent = o.text;
      const no = button('취소', () => end(false), 'pf-button btn-cancel'), yes = button(o.ok || '확인', () => end(true), 'pf-button btn-confirm ' + (o.danger ? 'danger' : 'primary'));
      el.querySelector('.pf-dialog-foot').append(...(o.only ? [yes] : [no, yes]));
      el.onclick = e => { if (e.target === el) end(false); };
      document.addEventListener('keydown', key, true);
      // 브라우저 <dialog>(효과 창, 동료 창)가 떠 있으면 그 안에 넣는다. 밖에 두면 dialog 뒤에 가려 누를 수 없다.
      let host = null; try { host = document.querySelector('dialog:modal'); } catch (e) { /* :modal 을 모르는 브라우저 */ }
      (host || document.body).append(el);
      // 지우는 일은 Enter 를 잘못 눌러도 일어나지 않게 취소에 초점을 둔다
      (o.danger && !o.only ? no : yes).focus({ preventScroll: true });
    });
  }
  // 브라우저의 alert 대신 쓰는 알림 창. 단추는 ‘확인’ 하나다. 뒤 코드를 멈추지 않으므로 알린 다음 바로 돌아가는 자리에만 쓴다.
  function notice(title, text) { return confirmBox({ title, text, only: true }); }
  // 호출부에서 만든 시트 조각만 받는다. 사용자 입력은 이 함수에 넘기기 전 이스케이프한다.
  function clearButton(action) {
    return action ? `<button type="button" class="spell-del" aria-label="선택 해제" onclick="event.stopPropagation();${action};">${icon('close')}</button>` : '';
  }
  document.addEventListener('keydown', event => {
    if (!event.target.matches?.('.growth-slot-body[role="button"]')) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) event.target.click();
    }
  });
  // 저장된 이름 끝의 영어 원래 이름은 보이지 않는다. ‘난민 (PC2)’ 같은 책 약자는 이름의 일부라 둔다
  const shortName = s => String(s || '').replace(/ \((?=[^()]*[a-z])[A-Za-z](?:[^<>()]|\([^<>()]*\))*\)$/, '');
  function slot({ value, onclick, icon: emblem, label, valueGlyph = '', bodyExtra = '', trailing = '', rar = '' }) {
    const display = shortName(value) || '선택 안 됨';
    return `<div class="growth-slot ${value ? 'filled' : ''}" onclick="${onclick}">
      <div class="growth-slot-icon">${emblem}</div>
      <div class="growth-slot-body"${onclick ? ' role="button" tabindex="0"' : ''}>
        <div class="growth-slot-label">${label || ''}</div>
        <div class="growth-slot-value${rar ? ' ' + rar : ''}">${display}${valueGlyph}</div>${bodyExtra}
      </div>${trailing || (onclick ? icon('next') : '')}
    </div>`;
  }
  // 코어 등급 0..4. 시트에 저장된 0/2/4/6/8은 호출부에서 2로 나눈다.
  function rankScale(rank) {
    return ['T','E','M','L'].map((letter, i) =>
      `<span class="teml-c${rank === i+1 ? ' on' : ''}">${letter}</span>`).join('');
  }
  function quantity(amount, action) {
    const step = (n, label) => `<button type="button" class="qty-btn" aria-label="수량 ${label}" onclick="event.stopPropagation();${action(n)}">${n > 0 ? '+' : '−'}</button>`;
    return `<span class="equip-qty">${step(-1,'줄이기')}<b>${Number(amount) || 1}</b>${step(1,'늘리기')}</span>`;
  }
  function counter(num, labelKo, onclickStr, filled, sub) {
    const subHtml = sub ? `<span class="growth-gear-sub">${sub}</span>` : '';
    const inner = filled ? icon('check') : num;
    return `<button type="button" class="growth-gear ${filled ? 'filled' : ''}" onclick="${onclickStr}">
      <span class="growth-gear-circle"><span class="growth-gear-num"${filled ? ' aria-label="완료" role="img"' : ''}>${inner}</span></span>
      <span class="growth-gear-label">${labelKo}${subHtml}</span>
    </button>`;
  }

  return Object.freeze({ icon, iconNode, drawIcon, button, picker, overlay, attr, arg, confirm: confirmBox, notice, slot, shortName, counter, rankScale, quantity, clearButton });
})();
