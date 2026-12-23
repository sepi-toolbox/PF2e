import {launch, PORT} from './oracle/lib.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await launch();
try {
  const p=await browser.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const shots=process.env.SHOTS;
  if(shots) fs.mkdirSync(shots,{recursive:true});
  const capture=async name=>{if(shots)await p.screenshot({path:shots+'/'+name+'.png'})};
  for (const [width,height] of [[1280,800],[390,844],[320,568],[844,390]]) {
    const mobile=width<=900;
    await p.setViewport({width,height,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
    await p.goto('http://localhost:'+PORT+'/index.html',{waitUntil:'domcontentloaded'});
    await p.waitForSelector('#dice-fab');
    assert.ok(await p.$eval('#dice-fab',b=>!b.offsetWidth));
    await p.evaluate(()=>{if(currentUser)throw Error('로그아웃 필요');selectMode('player')});
    await p.waitForFunction(()=>catalogsReady() && _loadComplete,{timeout:120000});
    const act=async s=>{
      await p.waitForSelector(s,{visible:true,timeout:4000});
      await (mobile?p.tap(s):p.click(s));
    };
    const fab='#dice-fab';
    const tray='#dice-tray.open';
    const close=tray+' .dice-tray-close';
    const inside=s=>p.$eval(s,n=>{
      const b=n.getBoundingClientRect();
      return b.width>0 && b.left>=0 && b.top>=0 && b.right<=innerWidth && b.bottom<=innerHeight &&
        n.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
    });
    await act('#right-tabs [data-tab=defense]');
    await p.waitForSelector(fab,{visible:true});
    assert.equal((await p.$$('#dice-fab,#mobile-dice,.pc-dice')).length,1);
    assert.ok(await inside(fab));
    const gap = height<=480 ? 24 : 32;
    const bottom = s=>p.$eval(s,n=>innerHeight-n.getBoundingClientRect().bottom);
    assert.equal(await bottom(fab),gap);
    await capture(width+'-widget');
    // 홈 표시줄에 필요한 공간은 디자인 여백과 별도로 확보한다.
    await p.evaluate(()=>document.documentElement.style.setProperty('--safe-bottom','34px'));
    assert.equal(await bottom(fab),gap+34);
    await p.evaluate(()=>document.documentElement.style.removeProperty('--safe-bottom'));
    await act(fab);
    assert.ok(await inside(close));
    assert.equal(await p.$eval(fab,b=>b.offsetWidth),0);
    assert.equal((await p.$$('.dice-btn')).length,7);
    await act('.dice-btn[onclick*="Pool(6)"]');
    await act('.dice-btn[onclick*="Pool(6)"]');
    await act('.dice-btn[onclick*="Pool(8)"]');
    assert.equal(await bottom(tray),gap);
    await capture(width+'-tray');
    await act('.dice-roll-btn');
    await p.waitForSelector('.dice-toast',{visible:true,timeout:20000});
    await act('.dice-log-toggle');
    await p.waitForSelector('.dice-log-entry',{visible:true,timeout:20000});
    assert.equal(await p.$eval('.dice-log-label',n=>n.textContent),'2d6 + 1d8');
    assert.match(await p.$eval('.dice-log-detail',n=>n.textContent),/d6:\d+, d6:\d+, d8:\d+/);
    await act('.dice-log-toggle');
    await act(close);
    await p.waitForSelector(fab,{visible:true});
    const drag=async left=>{
      const {x,y,width:w,height:h}=await (await p.$(fab)).boundingBox();
      const from=[Math.round(x+w/2),Math.round(y+h/2)];
      const to=[left?30:width-30,from[1]];
      if(mobile){
        await p.touchscreen.touchStart(...from);
        await p.touchscreen.touchMove(...to);
        await p.touchscreen.touchEnd();
      }else{
        await p.mouse.move(...from);
        await p.mouse.down();
        await p.mouse.move(...to,{steps:6});
        await p.mouse.up();
      }
      assert.equal(await p.$(tray),null);
      assert.equal(await p.$eval(fab,b=>b.getBoundingClientRect().x<innerWidth/2),left);
    };
    await drag(true);
    assert.equal(await bottom(fab),gap);
    // GM 시트 관리: 주사위 바로 위에 플레이어 전환 버튼이 선다
    await p.evaluate(()=>{document.body.classList.add('gm-sheet');_isGM=true;_currentSession={name:'시험',players:{}};_ensureGMSwitchFab()});
    await p.waitForSelector('#gm-switch-fab',{visible:true,timeout:4000});
    assert.ok(await p.evaluate(()=>{
      const area=document.querySelector('#right-content');
      area.scrollTop=area.scrollHeight;
      const last=Array.from(document.querySelectorAll('#panel-defense button')).filter(b=>b.offsetHeight).at(-1);
      return last.getBoundingClientRect().bottom+10<=document.querySelector('#gm-switch-fab').getBoundingClientRect().top;
    }),'플레이어 전환 버튼 위로 방어 마지막 행을 올릴 수 있어야 함');
    await act(fab);
    assert.ok(await inside(close));
    assert.equal(await p.$eval('#gm-switch-fab',b=>getComputedStyle(b).visibility),'hidden');
    await p.evaluate(()=>{document.body.classList.remove('gm-sheet');_isGM=false;_currentSession=null;document.querySelector('#gm-switch-fab').remove()});
    await p.keyboard.press('Escape');
    await drag(false);
    await act(fab);
    await act('#right-tabs [data-tab=weapons]');
    assert.equal(await p.$(tray),null);
    await act('[onclick="openWeaponBrowse()"]');
    assert.equal(await p.$eval(fab,b=>b.offsetWidth),0);
    if(mobile) {
      const action='.pc-gear-picker .modal-footer .gear-action';
      await p.waitForSelector(action,{visible:true,timeout:4000});
      assert.ok(await bottom(action) >= (height<=480 ? 16 : 24)-1);
      await p.evaluate(()=>document.documentElement.style.setProperty('--safe-bottom','34px'));
      assert.ok(await bottom(action) >= (height<=480 ? 16 : 24)+33);
    }
    await p.evaluate(()=>closeModal());
    console.log(width,'위젯 표시·굴림·기록·이동·닫기·선택창 통과');
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
