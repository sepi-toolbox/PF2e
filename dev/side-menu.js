// 플레이어 시트의 설정 메뉴 서랍. 폰은 화면 오른쪽 가장자리를 왼쪽으로 당기거나 손잡이(#menu-handle)를 눌러 열고, PC는 머리줄 톱니로 연다.
// 모양은 side-menu.css. 메뉴 안의 단추가 하는 일은 index.html 에 있다.
const PFMenu = (() => {
  'use strict';
  const wrap = document.getElementById('side-menu'), menu = document.getElementById('gear-menu'), handle = document.getElementById('menu-handle');
  const narrow = window.matchMedia('(max-width:900px)');
  const EDGE = 48;   // 이 안에서 시작해야 당기기로 본다. 안드로이드의 뒤로 가기 손짓(가장자리 20~40px)보다 안쪽에서도 잡히게 넓게 둔다
  let back = null;

  const isOpen = () => menu.classList.contains('open');
  function sync() {
    document.querySelectorAll('#hdr-gear,#lobby-header .hdr-gear-btn,#menu-handle').forEach(b => b.setAttribute('aria-expanded', String(isOpen())));
  }
  function prepare() { updateGearMenuSections(); renderSheetOpts(); updateSlotBar(); updateChangelogDot(); }
  function open() {
    if (isOpen()) return;
    back = document.activeElement;
    prepare();
    menu.classList.add('open'); wrap.classList.add('open');
    sync();
    menu.focus({ preventScroll: true });
  }
  function close() {
    if (!isOpen()) return;
    menu.classList.remove('open'); wrap.classList.remove('open');
    sync();
    if (back && back.isConnected && back.offsetWidth) back.focus({ preventScroll: true });
    back = null;
  }

  // ── 당겨서 열고 밀어서 닫기 ──
  let drag = null;   // {x, y, on(가로로 정해졌는가), was(시작할 때 열려 있었는가), w, p(열린 정도 0~1), t, lx, v(px/ms)}
  const blocked = () => document.querySelector('.modal-overlay:not(.hidden),.pf-veil:not(.hidden),dialog[open],.pi-overlay,#dice-tray.open,#gm-lobby-view:not(.hidden),#changelog-modal.open,#bugreport-modal.open,#boot-loading:not(.hidden),#mini-loader:not(.hidden)');
  // 옆으로 밀리는 줄(탭 줄 등)에 아직 오른쪽이 남아 있으면 그 줄에 양보한다
  function scrollsRight(el) {
    for (; el && el !== document.body; el = el.parentElement) {
      if (el.scrollWidth - el.clientWidth - el.scrollLeft > 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
    }
    return false;
  }
  function start(e) {
    drag = null;
    if (e.touches.length !== 1) return;
    const t = e.touches[0], was = isOpen();
    if (was ? !wrap.contains(e.target) || blocked() : !narrow.matches || t.clientX < innerWidth - EDGE || blocked() || e.target.closest('#dice-fab,input[type=range]') || (e.target !== handle && scrollsRight(e.target))) return;
    drag = { x: t.clientX, y: t.clientY, on: false, was, p: was ? 1 : 0, t: e.timeStamp, lx: t.clientX, v: 0 };
    document.addEventListener('touchmove', move, { passive: false });
  }
  function move(e) {
    if (!drag) return;
    if (e.touches.length !== 1) return end(null);
    const t = e.touches[0], dx = t.clientX - drag.x, dy = t.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2 || (drag.was ? dx < 0 : dx > 0)) return end(null);
      drag.on = true; drag.x = t.clientX;
      if (!drag.was) prepare();
      wrap.classList.add('dragging');
      drag.w = menu.offsetWidth;
      return e.preventDefault();
    }
    e.preventDefault();
    const dt = e.timeStamp - drag.t; if (dt > 0) drag.v = (t.clientX - drag.lx) / dt;
    drag.t = e.timeStamp; drag.lx = t.clientX;
    drag.p = Math.max(0, Math.min(1, (drag.was ? 1 : 0) - (t.clientX - drag.x) / drag.w));
    wrap.style.setProperty('--open', drag.p);
  }
  function end(e) {
    document.removeEventListener('touchmove', move, { passive: false });
    const d = drag; drag = null;
    if (!d || !d.on) return;
    if (e && e.cancelable) e.preventDefault();   // 손을 뗀 자리의 단추가 눌리지 않게
    if (e && e.timeStamp - d.t > 80) d.v = 0;   // 멈췄다가 뗀 것은 튕긴 것이 아니다
    const go = !e || e.type === 'touchcancel' ? d.was : Math.abs(d.v) > .35 ? d.v < 0 : d.p > (d.was ? .65 : .35);   // 어느 쪽이든 너비의 35%를 끌면 넘어간다
    void menu.offsetWidth;
    wrap.classList.remove('dragging'); wrap.style.removeProperty('--open');
    if (go !== d.was) (go ? open : close)();
  }
  document.addEventListener('touchstart', start, { passive: true });
  document.addEventListener('touchend', end, { passive: false });
  document.addEventListener('touchcancel', end);

  wrap.querySelector('.menu-scrim').onclick = close;
  handle.onclick = open;
  // 뜬 창(확인 창, 설정 창)이 있으면 그 창이 먼저 닫힌다
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.isComposing && !e.defaultPrevented && isOpen() && !blocked()) { e.preventDefault(); close(); } });
  sync();
  return Object.freeze({ open, close, isOpen });
})();
function toggleGearMenu(ev) { if (ev) ev.stopPropagation(); if (PFMenu.isOpen()) PFMenu.close(); else PFMenu.open(); }
function closeGearMenu() { PFMenu.close(); }
