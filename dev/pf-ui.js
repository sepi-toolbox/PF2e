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
  function slot({ value, onclick, icon: emblem, label, valueGlyph = '', bodyExtra = '', trailing = '' }) {
    const caption = String(label || '').replace(/ ([A-Z][a-zA-Z ]+)$/, ' <small>$1</small>');
    return `<div class="growth-slot ${value ? 'filled' : ''}" onclick="${onclick}">
      <div class="growth-slot-icon">${emblem}</div>
      <div class="growth-slot-body"${onclick ? ' role="button" tabindex="0"' : ''}>
        <div class="growth-slot-label">${caption}</div>
        <div class="growth-slot-value">${value || '선택 안 됨'}${valueGlyph}</div>${bodyExtra}
      </div>${trailing || (onclick ? icon('next') : '')}
    </div>`;
  }
  function counter(num, labelKo, labelEn, onclickStr, filled, sub) {
    const subHtml = sub ? `<span class="growth-gear-sub">${sub}</span>` : '';
    const inner = filled ? icon('check') : num;
    return `<button type="button" class="growth-gear ${filled ? 'filled' : ''}" onclick="${onclickStr}">
      <span class="growth-gear-circle"><span class="growth-gear-num"${filled ? ' aria-label="완료" role="img"' : ''}>${inner}</span></span>
      <span class="growth-gear-label">${labelKo}<span class="en">${labelEn}</span>${subHtml}</span>
    </button>`;
  }

  return Object.freeze({ icon, iconNode, drawIcon, button, picker, slot, counter, clearButton });
})();
