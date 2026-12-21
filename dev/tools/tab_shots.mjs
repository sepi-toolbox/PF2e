// 탭마다 화면을 찍는다 — 창 없는 크롬, 실제 index.html.  (dev 폴더에서, 파일 서버 8899가 켜져 있어야 함: sh tools/oracle/serve.zsh)
//   node tools/tab_shots.mjs [너비=1300] [높이=900] [캐릭터=S-cleric-prep|none] [탭,탭…]
//   캐릭터 = tools/oracle/actors/<이름>.json (Foundry 캐릭터 파일을 가져오기로 넣는다). none 이면 새 캐릭터 그대로.
//   탭 = growth,about,defense,weapons,equip,skills,spells,pets,actions (비우면 보이는 탭 전부)
//   그림은 $SHOTS (기본 <작업 폴더>/shots)에 t_<너비>_<탭>.png 로 남는다.
import { launch, openPage, HERE, WORK } from './oracle/lib.mjs';
import fs from 'fs'; import path from 'path';
const W = +(process.argv[2] || 1300), H = +(process.argv[3] || 900), ACT = process.argv[4] || 'S-cleric-prep';
const only = (process.argv[5] || '').split(',').filter(Boolean);
const OUT = process.env.SHOTS || path.join(WORK, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await launch();
try {
  const { p, log } = await openPage(b);
  if (W !== 1300 || H !== 900) {
    // 휴대폰 너비로 바꾸면 페이지가 다시 열려 모드 선택으로 돌아간다 → 플레이어 모드로 다시 들어간다
    await p.setViewport({ width: W, height: H, deviceScaleFactor: 1, isMobile: W < 600, hasTouch: W < 600 });
    await sleep(1500);
    await p.waitForFunction(() => typeof catalogsReady === 'function', { timeout: 60000 });
    await p.evaluate(() => { try { selectMode('player'); } catch (e) {} });
    await p.waitForFunction(() => { try { return catalogsReady() && _loadComplete; } catch (e) { return false; } }, { timeout: 120000 });
    await sleep(1500);
  }
  if (ACT !== 'none') {
    const a = JSON.parse(fs.readFileSync(path.join(HERE, 'actors', ACT + '.json'), 'utf8'));
    await p.evaluate(async (a) => { await PFImport.apply(a); }, a);
    await sleep(500);
  }
  const tabs = await p.evaluate(() => Array.from(document.querySelectorAll('#right-tabs .tab')).filter(x => x.offsetParent).map(x => x.dataset.tab + ':' + x.textContent.trim()));
  console.log('보이는 탭:', tabs.join(' | '));
  for (const t of tabs.map(x => x.split(':')[0])) {
    if (only.length && !only.includes(t)) continue;
    const el = await p.$(`#right-tabs .tab[data-tab="${t}"]`);
    await el.evaluate(e => e.scrollIntoView({ inline: 'center', block: 'nearest' }));
    const bx = await el.boundingBox();
    await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2);   // 실제 클릭(함수 직접 호출 아님)
    await sleep(350);
    const vis = await p.evaluate(() => ({ panel: (document.querySelector('#right-content > .panel.active') || {}).id || null, active: (document.querySelector('#right-tabs .tab.active') || {}).textContent }));
    const f = path.join(OUT, `t_${W}_${t}.png`);
    await p.screenshot({ path: f });
    console.log(t, JSON.stringify(vis), '→', f);
  }
  console.log('눈에 보이는 <select>:', await p.evaluate(() => Array.from(document.querySelectorAll('select')).filter(x => x.offsetParent).length), '(0이어야 함)');
  if (log.length) console.log('페이지 오류:\n' + [...new Set(log)].slice(0, 8).join('\n'));
} finally { await b.close(); }
