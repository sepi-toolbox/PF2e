// 장비 파일이 일시적으로 실패해도 빈 카탈로그가 고정되지 않아야 한다.
import { launch, PORT } from './oracle/lib.mjs';
import assert from 'node:assert/strict';
const browser=await launch();
try {
  for (const persistent of [true,false]) {
    const p=await browser.newPage();
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.setViewport({width:390,height:800,isMobile:true,hasTouch:true});
    await p.setBypassServiceWorker(true);
    await p.setRequestInterception(true);
    let failed=0, available=false;
    p.on('request',request=>{
      if (!new URL(request.url()).pathname.endsWith('/store/equipment.json') || available) return request.continue();
      failed++;
      if (!persistent) available=true;
      return request.respond({status:failed%2 ? 503 : 200,contentType:'application/json',body:'[]'});
    });
    await p.goto('http://localhost:'+PORT+'/index.html',{waitUntil:'domcontentloaded'});
    await p.evaluate(()=>selectMode('player'));
    await p.waitForFunction(()=>catalogsReady()&&_loadComplete,{timeout:120000});
    await p.tap('#right-tabs [data-tab=defense]');
    await p.tap('[onclick="openShieldBrowse()"]');
    if (persistent) {
      await p.waitForSelector('.gear-search-reset',{visible:true,timeout:10000});
      assert.ok(failed>=2);
      assert.equal(await p.evaluate(()=>_equipDataReady),false);
      await p.tap('.gear-filter');
      await p.type('#modal-search','강철');
      available=true;
      await p.tap('.gear-search-reset');
      assert.equal(await p.$eval('#modal-search',el=>el.value),'강철');
    } else assert.equal(failed,1);
    const row='[data-gear="steel-shield"]';
    await p.waitForSelector(row,{visible:true,timeout:15000});
    await p.tap(row);
    assert.ok(await p.$eval('.gear-action',b=>!b.disabled));
    assert.deepEqual(errors,[]);
    console.log(persistent?'연속 503·빈 배열 응답 후 검색어 유지·재시도 성공':'첫 요청 503 후 자동 복구 성공');
    await p.close();
  }
} finally { await browser.close(); }
