// 저장본의 글이 화면에서 태그, 속성, 코드로 새는지 찾는다. 손으로 돌리는 도구다(한 번에 4~6분, 전체 시험에는 들지 않는다).
// 저장본의 글자 칸마다 표시를 심어 시트에 올리고, 탭마다 단추를 하나씩 누른다. 눌러서 열린 창 안의 줄과 단추까지 누른다.
// 표시가 실행되거나(html), 속성으로 들어가거나(dq, sq), 단추의 코드로 들어가면(js) 그 칸을 적는다. '새는 칸 0, 깨진 코드 0' 이 나와야 한다.
//   PF_PORT=8898 node tools/save_text_crawl.mjs [pc|m] [html|dq|sq|js] [T-gear 같은 정답지 이름]
//   TABS=equip,spells  몇 탭만.  SHOW=1  누른 단추를 적는다.
// 화면에 저장본의 글을 넣는 코드를 새로 쓰거나 고쳤으면 네 방식(html, dq, sq, js)을 PC와 폰으로 한 번씩 돌린다.
import fs from 'fs';
import { launch, HERE, PORT } from './oracle/lib.mjs';
const w = n => new Promise(r => setTimeout(r, n));
const G = HERE + '/';
const M = process.argv[2] === 'm', MODE = process.argv[3] || 'html', SRC = process.argv[4] || 'T-gear';
const MODES = { html: i => '<img src=x onerror="__x(' + i + ')">', dq: i => '" onmouseover="__x(' + i + ')" data-z="', sq: i => "' onmouseover='__x(" + i + ")' data-z='", js: i => "');__x(" + i + ");//" };
if (!MODES[MODE]) { console.log('방식은 html, dq, sq, js 가운데 하나입니다.'); process.exit(2); }
const b = await launch(), p = await b.newPage(), log = [];
p.on('pageerror', e => log.push('PAGEERR ' + String(e.message).slice(0, 300)));
p.on('console', m => { if (m.type() === 'error') log.push('CONSOLE ' + m.text().slice(0, 200)); });
p.on('dialog', d => { log.push('DIALOG ' + d.type() + ': ' + d.message().slice(0, 200)); d.accept().catch(() => {}); });
await p.setViewport({ width: M ? 390 : 1360, height: 800, isMobile: M, hasTouch: M, deviceScaleFactor: 1 });
await p.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => typeof catalogsReady === 'function' && typeof selectMode === 'function', { timeout: 60000 });
await w(700); await p.evaluate(() => selectMode('player'));
await p.waitForFunction(() => { try { return catalogsReady() && _loadComplete } catch (e) { return false } }, { timeout: 90000 });
await w(900);
const ev = (f, ...a) => p.evaluate(f, ...a), t = { b, log };
if (fs.existsSync(G + 'actors/' + SRC + '.json')) { await ev(a => { PFImport.apply(a); }, JSON.parse(fs.readFileSync(G + 'actors/' + SRC + '.json'))); await w(1500); }
else { await ev(g => { _resetSheetForSwitch(); loadData(g); recalcAll(); }, JSON.parse(fs.readFileSync(G + 'golden/' + SRC + '.json')).save); await w(600); }
const save = await ev(() => JSON.parse(JSON.stringify(collectData())));
const paths = [], tag = () => MODES[MODE](paths.length - 1);
const skip = /^(id|slug|_type|catSlug|_holdMode|rarity|selected\w+|vision|tradition|type|_featId|_grantedBy|key|attr|kind|how|flag|uuid|img|icon|src|_id|ref|slot|mode|hands|cat)$/;
const want = (v, k) => v && !skip.test(k) && !/^-?[\d.]+$/.test(v) && !/^[a-z0-9_-]+$/.test(v) && !/^data:|^https?:/.test(v) && v.length < 400;
(function walk(o, at, key) {
  if (Array.isArray(o)) o.forEach((v, i) => { if (typeof v === 'string') { if (want(v, key)) { paths.push(at + '[]'); o[i] = v + tag(); } } else walk(v, at + '[]', key); });
  else if (o && typeof o === 'object') for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string') { if (want(v, k)) { paths.push(at + '.' + k); o[k] = v + tag(); } } else walk(v, at + '.' + k, k); }
})(save, '', '');
const add = (name, fn) => { paths.push(name); fn(tag()); };
add('동료', g => { (save.pets = save.pets || []).push({ name: '동료' + g, type: '유형' + g, kind: 'custom', notes: '메모' + g, hp: { max: 10, cur: 10 }, ac: 15, speed: 25, size: '소형' + g, senses: '감각' + g, attacks: [{ name: '물기' + g, hit: 5, dmg: '1d6' + g }] }); });
add('수납함', g => { (save.containers = save.containers || []).push({ name: '자루' + g, items: [{ name: '물건' + g, qty: 2, bulk: 0 }] }); });
add('제조법', g => { (save.formulas = save.formulas || []).push({ name: '제조법' + g, level: 1 }); });
add('언어', g => { (save.languages = save.languages || []).push('말' + g); });
add('지식', g => { (save.customLores = save.customLores || []).push({ name: '지식' + g, prof: 2 }); });
add('직접 만든 장비', g => { save.equip.push({ name: '직접 만든 물건' + g, qty: 2, bulk: 0, _custom: true, desc: '설명' + g, price: '5gp' + g }); });
add('직접 만든 무기', g => { save.weapons.push({ id: 'w-x', name: '직접 만든 무기' + g, dmg: '1d6 S' + g, traits: '특성' + g, category: '단순' + g }); });
add('이름', g => { save.fields.name = (save.fields.name || '') + g; });
const fired = new Map();
await p.exposeFunction('__report', (i, where) => { if (!fired.has(i)) fired.set(i, where); });
await ev(() => { window.__where = ''; window.__x = i => window.__report(i, window.__where); window.addEventListener('error', e => console.error('ERRAT ' + window.__where + ' :: ' + e.message + ' @ ' + String(e.filename).split('/').pop() + ':' + e.lineno)); });
const reload = () => ev(s => { for (const id of ['pf-confirm']) document.getElementById(id)?._end?.(false); try { closeModal(); } catch (e) {} _resetSheetForSwitch(); loadData(s); recalcAll(); }, save);
await reload(); await w(600);
const tabs = (process.env.TABS || 'growth,about,defense,weapons,equip,skills,spells,pets,feats,actions').split(',');
let clicks = 0; const broken = new Set(); const perTab = {};
await ev(() => { window.__done = new Set(); });
for (const tab of tabs) {
  perTab[tab] = 0;
  for (let k = 0; k < 260; k++) {
    const r = await ev(async (tab) => {
      const wait = n => new Promise(r => setTimeout(r, n));
      const out = { attr: [], js: [], broken: [], label: '', end: false };
      const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
      const scan = () => {
        for (const e of document.querySelectorAll('[onmouseover]')) { const m = /__x\((\d+)\)/.exec(e.getAttribute('onmouseover')); if (m) out.attr.push(+m[1]); }
        for (const e of document.querySelectorAll('[onclick],[onchange],[oninput]')) for (const an of ['onclick', 'onchange', 'oninput']) {
          const src = e.getAttribute(an); if (!src || src.indexOf('__x') < 0) continue;
          const scope = new Proxy({}, { has: () => true, get: (t, k) => k === Symbol.unscopables ? undefined : k === '__x' ? (j => { out.js.push(j); }) : stub });
          try { new Function('scope', 'with(scope){' + src + '\n}').call(stub, scope); } catch (x) { if (x instanceof SyntaxError) out.broken.push(src.slice(0, 90)); }
        }
      };
      const closeAll = () => {
        document.getElementById('pf-confirm')?._end?.(false);
        document.querySelectorAll('dialog[open]').forEach(d => d.close());
        document.querySelector('.bonus-roll-overlay')?.remove();
        try { if (typeof ProfInfo !== 'undefined') ProfInfo.close(); } catch (x) {}
        try { if (typeof _closeChipMenu === 'function') _closeChipMenu(); if (typeof _closeWeaponPopup === 'function') _closeWeaponPopup(); if (typeof closeCustomCreateModal === 'function') closeCustomCreateModal(); } catch (x) {}
        try { if (!document.getElementById('modal-overlay').classList.contains('hidden')) closeModal(); } catch (x) {}
        document.querySelectorAll('.pf-veil:not(.hidden):not(#sync-block)').forEach(v => { if (v.id !== 'pf-confirm') v.classList.add('hidden'); });
        try { if (typeof closeGearMenu === 'function') closeGearMenu(); } catch (x) {}
      };
      const cur = document.querySelector('.tab.active')?.dataset.tab;
      if (cur !== tab) { switchTab(tab); await wait(80); }
      const bad = /초기화|로그인|나가기|로그아웃|내보내기|가져오기|파일|인쇄|새 창|새 캐릭터|불러오기|세션|공유|GM|백업|복원|삭제하기|계정/;
      const sig = e => e.tagName + '|' + (e.getAttribute('onclick') || e.id || e.className || '').slice(0, 120) + '|' + (e.textContent || '').trim().slice(0, 40);
      const els = [...document.querySelectorAll('button, [onclick], [role=button], .feat-entry, .equip-card-main, summary')].filter(e => e.offsetParent !== null && !e.disabled && !e.closest('a[href]') && !e.closest('#pf-confirm') && !e.classList.contains('tab'));
      const later = x => /Subtab|subtab|switchFeat|setFilter|toggleSection/.test((x.getAttribute('onclick') || '') + ' ' + x.className);
      const left = els.filter(x => !window.__done.has(sig(x)));
      const e = left.find(x => !later(x)) || left[0];
      if (!e) { out.end = true; scan(); return out; }
      window.__done.add(sig(e));
      const txt = (e.textContent || e.title || e.getAttribute('aria-label') || '').trim().slice(0, 30);
      if (bad.test(txt) || bad.test(e.title || '') || bad.test(e.getAttribute('aria-label') || '')) return out;
      out.label = tab + ' ' + txt; window.__where = out.label;
      try { e.click(); } catch (x) { if (x instanceof SyntaxError) out.broken.push('click ' + out.label); }
      await wait(60); scan();
      const inner = [...document.querySelectorAll('#modal-overlay:not(.hidden) .opt-row, #modal-overlay:not(.hidden) [onclick], #modal-overlay:not(.hidden) button, .pf-veil:not(.hidden) button, dialog[open] button, dialog[open] [onclick], #chip-menu .chip-menu-item, .bonus-roll-overlay button, #profinfo-overlay button, .weapon-popup button, .weapon-popup [onclick]')].filter(x => x.offsetParent !== null && !/삭제|확인|선택|획득|구매|취소|닫기|적용|추가|저장|회복|해제|판매|버리기|제거|지우기|✕|×/.test((x.textContent || x.title || x.getAttribute('aria-label') || '').trim())).slice(0, 14);
      for (const x of inner) { if (!x.isConnected) continue; window.__where = out.label + ' > ' + (x.textContent || '').trim().slice(0, 20); try { x.click(); } catch (er) { if (er instanceof SyntaxError) out.broken.push('click ' + window.__where); } await wait(30); scan(); }
      closeAll();
      return out;
    }, tab).catch(e => ({ attr: [], js: [], broken: ['EVAL ' + String(e.message).slice(0, 80)], label: '' }));
    if (r.end) { for (const j of [...r.attr, ...r.js]) if (!fired.has(j)) fired.set(j, tab + ' (끝)'); break; }
    if (r.label) { clicks++; perTab[tab]++; if (process.env.SHOW) console.log('  ·', r.label); }
    for (const j of [...r.attr, ...r.js]) if (!fired.has(j)) fired.set(j, r.label);
    r.broken.forEach(b => broken.add(b));
    if (k % 25 === 24) { await reload(); await w(250); }   // 눌러서 바뀐 것을 되돌린다
  }
  await reload(); await w(300);
}
console.log(JSON.stringify(perTab));
await w(600);
console.log(M ? '폰' : 'PC', MODE, SRC, '누른 횟수', clicks, '새는 칸', fired.size, '깨진 코드', broken.size);
const by = {}; for (const [i, where] of fired) { const k = paths[i] || i; (by[k] = by[k] || []).push(where); }
for (const k of Object.keys(by)) console.log('  ', k, '←', [...new Set(by[k])].slice(0, 3).join(' | '));
for (const b of [...broken].slice(0, 15)) console.log('   깨짐:', b);
const e = t.log.filter(x => !/favicon|ERR_|net::|Failed to load/.test(x)); if (e.length) console.log('오류', [...new Set(e)].slice(0, 10));
await Promise.race([t.b.close(), w(3000)]); process.exit(0);
