// 화면 검수용: 모든 탭을 찍고 수상한 자리를 잰다. 고치지는 않는다.
//   PF_PORT=8893 node tools/ui_tabs.mjs <저장 폴더> pc|m [캐릭터=druid-05] [가로] [세로]
//   세로를 크게(예: 2400) 주면 아래까지 한 장에 담긴다. 서버는 미리 띄워 둔다(python3 -m http.server 8893 --bind 127.0.0.1)
import fs from 'fs'; import path from 'path'; import { launch, openPage, HERE } from './oracle/lib.mjs';
const [out, kind, id = 'druid-05', W, H] = process.argv.slice(2), M = kind === 'm', w = n => new Promise(r => setTimeout(r, n)); fs.mkdirSync(out, { recursive: true });
const width = +W || (M ? 390 : 1360), height = +H || (M ? 844 : 850), b = await launch(), { p, log } = await openPage(b);
await p.setViewport({ width, height, isMobile: M, hasTouch: M, deviceScaleFactor: M ? 2 : 1 }); await w(900);
await p.waitForFunction(() => typeof catalogsReady === 'function' && typeof selectMode === 'function'); await p.evaluate(() => selectMode('player')); await p.waitForFunction(() => catalogsReady() && _loadComplete, { timeout: 60000 }); await w(600);
await p.evaluate(g => { _resetSheetForSwitch(); loadData(g); recalcAll(); }, JSON.parse(fs.readFileSync(path.join(HERE, 'golden', id + '.json'))).save); await w(500);
const tabs = await p.$$eval('#right-tabs .tab', l => l.filter(t => t.offsetWidth).map(t => t.dataset.tab));
for (const t of tabs) {
  await p.evaluate(t => { switchTab(t); scrollTo(0, 0); }, t); await w(450); await p.screenshot({ path: `${out}/${kind}_${width}_${id}_${t}.png` });
  const r = await p.evaluate(M => {
    const see = [...document.querySelectorAll('#app-layout *')].filter(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.offsetWidth), nm = e => (e.id ? '#' + e.id : '.' + String(e.className).split(' ')[0]) + '‘' + e.textContent.trim().slice(0, 12) + '’', u = l => [...new Set(l)].slice(0, 8);
    const text = see.filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
    return { '가로 넘침': document.documentElement.scrollWidth - innerWidth, '글자 잘림': u(text.filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible').map(nm)),
      '작은 글자(11px 미만)': u(text.filter(e => parseFloat(getComputedStyle(e).fontSize) < 11).map(nm)), '작은 단추': u(see.filter(e => e.matches('button,[onclick],input,a') && Math.min(e.offsetWidth, e.offsetHeight) < (M ? 32 : 20)).map(e => nm(e) + e.offsetWidth + 'x' + e.offsetHeight)) };
  }, M);
  console.log(`[${kind} ${width} ${t}]`, Object.entries(r).filter(([, v]) => Array.isArray(v) ? v.length : v > 0).map(([k, v]) => k + ': ' + v).join(' | ') || '걸린 것 없음');
}
console.log('오류', log.filter(x => /PAGEERR/.test(x)).slice(0, 5)); await Promise.race([b.close(), w(3000)]); process.exit(0);
