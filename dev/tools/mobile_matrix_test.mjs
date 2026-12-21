// 저장 표본 전체에서 탭을 전환하며 휴대폰 너비와 스크롤 끝을 검사한다.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {launch, openPage, HERE} from './oracle/lib.mjs';
const browser=await launch();
try {
  const {p,log}=await openPage(browser);
  const folder=HERE+'/golden';
  const files=fs.readdirSync(folder).filter(s=>s.endsWith('.json')).sort();
  const failures=[];
  for(const width of [320,390]){
    await p.setViewport({width,height:width===320?568:844,isMobile:true,hasTouch:true});
    await p.waitForFunction(()=>typeof catalogsReady==='function');
    if(width===320) await p.evaluate(()=>selectMode('player'));
    await p.waitForFunction(()=>catalogsReady() && _loadComplete,{timeout:120000});
    for(const file of files) {
      const actor=JSON.parse(fs.readFileSync(folder+'/'+file,'utf8'));
      const errors=await p.evaluate(data=>{
        _resetSheetForSwitch();
        loadData(data);
        _rebuildAllUI();
        recalcAll();
        const errors=[];
        const tabs=[...document.querySelectorAll('#right-tabs button[data-tab]')];
        if(tabs.length!==10)errors.push('탭 수');
        for(const b of tabs) {
          const t=b.dataset.tab;
          b.click();
          const scroll=document.querySelector(t==='growth'?'#sidebar':'#right-content');
          const panel=t==='growth'?scroll:document.querySelector('#panel-'+t);
          if(!panel.offsetHeight||!b.offsetWidth)errors.push(t+' 숨김');
          if(scroll.scrollWidth>scroll.clientWidth+1){
            const outside=[...panel.querySelectorAll('*')].filter(n=>n.getBoundingClientRect().right>innerWidth+1);
            errors.push([t,scroll.scrollWidth-scroll.clientWidth,outside.slice(0,3).map(n=>n.id||n.className)]);
          }
          scroll.scrollTop=scroll.scrollHeight;
          if(scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight>1 || scroll.getBoundingClientRect().bottom>innerHeight+1)errors.push(t+' 스크롤');
          scroll.scrollTop=0;
        }
        return errors;
      },actor.save);
      if(errors.length){failures.push([width,file,errors]);console.log(width,file,JSON.stringify(errors))}
    }
    console.log(width+'px · '+files.length+'명 × 10개 탭 검사');
  }
  assert.deepEqual(log.filter(m=>m.startsWith('PAGEERR')),[]);
  assert.deepEqual(failures,[]);
} finally {await browser.close()}
