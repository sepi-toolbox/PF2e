// 로컬 개발 서버에서 node tools/mobile_scroll_test.mjs
import { launch, openPage, HERE } from './oracle/lib.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser = await launch();
try {
  const {p,log} = await openPage(browser);
  const sizes = [[360,740,96],[390,844,120],[320,568,88],[844,390,64],[390,844,0]];
  const view = (width,height)=>p.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await view(...sizes[0]);
  await p.waitForFunction(()=>typeof catalogsReady==='function');
  await p.evaluate(()=>selectMode('player'));
  await p.waitForFunction(()=>catalogsReady() && _loadComplete,{timeout:120000});
  const actor = JSON.parse(fs.readFileSync(HERE+'/actors/P-fighter-gear.json','utf8'));
  await p.evaluate(a=>PFImport.apply(a),actor);
  await p.tap('#right-tabs [data-tab="defense"]');

  // 헤드리스에서는 vh와 dvh가 같다. 주소창이 보일 때 dvh만 줄어드는 상황을 모사한다.
  await p.evaluate(()=>{
    const css = [...document.styleSheets].find(s=>s.href?.includes('/mobile-sheet.css'));
    const bodyRule = [...css.cssRules].find(r=>r.selectorText==='body');
    if (bodyRule.style.height!=='100dvh') throw Error('모바일 시트의 동적 높이 확인 필요');
    bodyRule.style.height='calc(100dvh - var(--toolbar))';
    const bar=document.createElement('div');
    bar.style.cssText='position:fixed;inset:auto 0 0;height:var(--toolbar);background:#ededed;color:#222;display:grid;place-items:center;z-index:99999;overflow:hidden';
    bar.textContent='테스트용 브라우저 도구 막대';
    document.body.append(bar);
  });
  for (const [width,height,inset] of sizes) {
    await view(width,height);
    await p.evaluate(h=>{
      document.documentElement.style.setProperty('--toolbar',h+'px');
      document.querySelector('#right-content').scrollTop=0;
    },inset);
    const end=height-inset;
    for(let n=0;n<8;n++) {
      const remains=await p.$eval('#right-content',el=>el.scrollHeight-el.clientHeight-el.scrollTop);
      if(remains<1) break;
      const x=Math.round(width*.47), y=end-35;
      await p.touchscreen.touchStart(x,y);
      for(let j=1;j<=10;j++) await p.touchscreen.touchMove(x,Math.round(y-(y-120)*j/10));
      await p.touchscreen.touchEnd();
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    }
    const info=await p.evaluate(()=>{
      const area=document.querySelector('#right-content');
      const last=[...document.querySelectorAll('#panel-defense button')].filter(b=>b.offsetHeight).at(-1);
      const box=last.getBoundingClientRect();
      return {bottom:area.getBoundingClientRect().bottom,rest:area.scrollHeight-area.clientHeight-area.scrollTop,
        last:last.closest('[id]').id,label:last.textContent,lastY:box.bottom,widgetTop:document.querySelector('#dice-fab').getBoundingClientRect().top,
        reachable:last.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))};
    });
    console.log(width,height,end,info);
    if(process.env.SHOTS) {
      fs.mkdirSync(process.env.SHOTS,{recursive:true});
      await p.screenshot({path:process.env.SHOTS+'/defense-'+width+'-'+inset+'.png'});
    }
    assert.ok(info.widgetTop-info.lastY>=10,'방어 탭의 마지막 행과 주사위 위젯 사이 여백');
    assert.ok(info.bottom<=end+1 && info.rest<=1 && info.lastY<=end && info.reachable,'방어 탭의 마지막 버튼까지 스크롤할 수 있어야 함');
  }
  assert.deepEqual(log.filter(s=>s.startsWith('PAGEERR')),[]);
} finally {await browser.close()}
