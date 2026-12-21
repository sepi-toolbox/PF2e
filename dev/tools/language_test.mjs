// 로컬 개발판에서 node tools/language_test.mjs
import {launch,PORT} from './oracle/lib.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const b=await launch();
try {
  for(const width of [1280,390,320]) {
    const p=await b.newPage(), errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('dialog',d=>d.accept());
    const mobile=width<900;
    await p.setViewport({width,height:width===320?568:800,isMobile:mobile,hasTouch:mobile});
    await p.goto('http://localhost:'+PORT+'/index.html',{waitUntil:'domcontentloaded'});
    await p.evaluate(()=>selectMode('player'));
    await p.waitForFunction(()=>catalogsReady() && _loadComplete,{timeout:120000});
    await p.waitForSelector(mobile?'#right-tabs [data-tab=growth]':'#sidebar .growth-slot',{visible:true});
    const act=async selector=>{
      await p.waitForSelector(selector,{visible:true,timeout:5000});
      await (mobile?p.tap(selector):p.click(selector));
    };
    const edit='[onclick="addLanguage()"]', apply='#modal-overlay .picker-apply', cancel='#modal-overlay .btn-cancel';
    const tab=id=>act('#right-tabs [data-tab="'+id+'"]');
    const lang=id=>act('#modal-options [data-language="'+id+'"]');
    const check=async ids=>{
      assert.deepEqual(await p.evaluate(()=>collectData().languages),ids);
      const names=await p.$$eval('#language-list>div>span:first-child',els=>els.map(el=>el.innerText.trim()));
      assert.deepEqual(names,ids.map(id=>({common:'공통어',dwarven:'드워프어',elven:'엘프어'}[id])));
    };
    const ancestry=async name=>{
      if(mobile) await tab('growth');
      await act(`#growth-plan [onclick="openModal('ancestry')"]`);
      await p.waitForSelector('#modal-options .opt-row-name',{visible:true,timeout:4500});
      assert.ok(await p.$$eval('#modal-options .opt-row-name',(els,name)=>{
        const target=els.find(el=>el.firstChild.textContent.trim()===name);
        if(target)target.dataset.test='anc';
        return !!target;
      },name));
      if(!await p.$eval('#modal-options [data-test=anc]',el=>!!el.closest('.opt-row.expanded'))) {
        await act('#modal-options [data-test=anc]');
      }
      await p.waitForSelector('#modal-overlay .picker-apply:enabled',{timeout:4000});
      await act(apply);
      await tab('about');
    };
    await ancestry('인간');
    await check(['common']);
    await act(edit);
    await p.type('#modal-search','dwar');
    await lang('dwarven');
    assert.deepEqual(await p.evaluate(()=>collectData().languages),['common']);
    await act(apply);
    await p.waitForSelector('#modal-overlay.hidden');
    await check(['common','dwarven']);
    if(process.env.SHOTS){
      fs.mkdirSync(process.env.SHOTS,{recursive:true});
      await p.$eval('#language-list',el=>el.scrollIntoView({block:'center'}));
      await new Promise(r=>setTimeout(r,300));
      await p.screenshot({path:process.env.SHOTS+'/'+width+'-languages.png'});
    }
    await act(edit);
    await lang('dwarven');
    await lang('elven');
    await act(cancel);
    await check(['common','dwarven']);
    await act('#about-deity .growth-slot');
    await p.type('#modal-search','desna');
    await p.waitForSelector('#modal-options [data-id=desna]',{visible:true,timeout:3000});
    await act(cancel);
    // 같은 검색창을 사용하는 동료/사역마 편집 창을 열었다 닫아도 장비 필터가 동작해야 한다.
    await p.evaluate(()=>{
      state.pets.push({name:'테스트',isFamiliar:true,familiarAbilities:[],conditions:{}});
      const i=state.pets.length-1;
      openPetConditions(i); closeModal();
      openFamiliarAbilities(i); closeModal();
      state.pets.pop();
    });
    for(const [id,button,q,expected] of [
      ['equip',mobile?'#mobile-equip-add button':'#gear-tools button','밧줄','밧줄'],
      ['weapons','[onclick="openWeaponBrowse()"]','롱소드','롱소드'],
      ['defense','#armor-card [onclick="openArmorBrowse()"]','비늘','비늘 갑옷']
    ]){
      await tab(id);
      await act(button);
      if(mobile && id==='equip')await act('.gear-filter');
      await p.waitForSelector('#modal-search',{visible:true,timeout:4000});
      await p.type('#modal-search',q);
      const found=await p.$$eval('#modal-options .opt-row',els=>els.filter(e=>e.offsetWidth).map(e=>e.innerText));
      assert.ok(found.some(t=>t.includes(expected)),width+' '+id+' '+JSON.stringify(found.slice(0,3)));
      assert.ok(found.every(t=>t.includes(q)),id+' 검색 필터');
      if(process.env.SHOTS){
        await new Promise(r=>setTimeout(r,300));
        await p.screenshot({path:process.env.SHOTS+'/'+width+'-'+id+'.png'});
      }
      await act('#modal-options .opt-row');
      const details=mobile?(id==='equip'?'.mobile-choice':'#modal-options .opt-row-detail.open .btn-give'):'#modal-detail .btn-give';
      await p.waitForSelector(details,{visible:true,timeout:4000});
      assert.ok(await p.evaluate(()=>!!modalSelected),id+' 검색 결과 선택');
      await act('#modal-overlay .modal-footer button:first-of-type');
    }
    console.log(width,'언어·동료 창 닫은 뒤 장비·무기·갑옷 검색 통과');
    await p.evaluate(()=>{const data=JSON.parse(JSON.stringify(collectData()));_resetSheetForSwitch();loadData(data);recalcAll();});
    await tab('about');
    await check(['common','dwarven']);
    await act(edit);
    await lang('dwarven');
    await act(apply);
    await check(['common']);
    await ancestry('엘프');
    await check(['common','elven']);
    assert.deepEqual(errors,[]);
    console.log(width,'언어 추가·확인·취소·신격 검색·저장본 복원·삭제·혈통 전환 통과');
    await p.close();
  }
} finally {await b.close();}
