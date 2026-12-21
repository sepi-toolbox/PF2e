// 장비 추가 창 하나에서 무기, 갑옷, 방패, 일반 물품을 찾고 획득한다.
import {launch,PORT} from './oracle/lib.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const b=await launch();
try {
  for(const width of [390,1280,320]) {
    const p=await b.newPage(),errors=[],mobile=width<=900;
    p.on('pageerror',e=>errors.push(e.message));
    await p.setViewport({width,height:width===320?568:800,isMobile:mobile,hasTouch:mobile});
    await p.goto('http://localhost:'+PORT+'/index.html',{waitUntil:'domcontentloaded'});
    await p.evaluate(()=>selectMode('player'));
    await p.waitForFunction(()=>catalogsReady()&&_loadComplete,{timeout:120000});
    const visible=s=>p.waitForSelector(s,{visible:true,timeout:5000});
    const act=async s=>{await visible(s);await (mobile?p.tap(s):p.click(s))};
    const search=async q=>{
      await visible('#modal-search');
      await p.$eval('#modal-search',el=>{el.value='';el.dispatchEvent(new Event('input'))});
      await p.type('#modal-search',q);
    };
    await act('#right-tabs [data-tab=equip]');
    const start=await p.evaluate(()=>state.equip.length);
    const row=slug=>'#modal-options [data-gear="'+slug+'"]';
    for(const [q,slug,type] of [['롱소드','longsword','weapon'],['비늘갑옷','scale-mail','armor'],['강철 방패','steel-shield','shield'],['밧줄','rope',null]]){
      await act(mobile?'#mobile-equip-add button':'#gear-tools button');
      if(mobile)await act('.gear-filter');
      await search(q);
      assert.ok(await p.$(row(slug)),width+' 장비 탭에서 '+q+' 누락');
      if(process.env.SHOTS){
        fs.mkdirSync(process.env.SHOTS,{recursive:true});
        await new Promise(r=>setTimeout(r,300));
        await p.screenshot({path:process.env.SHOTS+'/'+width+'-'+slug+'.png'});
      }
      if(type==='weapon'){
        await act('#equip-subtabs [data-sub=armor]');
        assert.equal(await p.$(row(slug)),null);
        await act('.gear-search-reset');
        assert.ok(await p.$(row(slug)));
        for(const term of ['무기','Long Sword','롱 소드'.normalize('NFD')]){
          await search(term);
          assert.ok(await p.$(row(slug)),term);
        }
      }
      await act(row(slug));
      await visible(mobile?'.mobile-choice':'#modal-detail .btn-give');
      if(type==='shield'){
        const detail=mobile?'.mobile-choice':'#modal-detail';
        assert.ok(await p.$eval(detail,e=>e.innerText.includes('경도') && e.innerText.includes('나무 방패')));
        assert.equal(await p.$(detail+' .modal-detail-desc table'),null);
      }
      await act(mobile?'.gear-action':'#modal-detail .btn-give');
      assert.deepEqual(await p.evaluate(()=>{const e=state.equip.at(-1);return [e._data.id,e._type]}),[slug,type]);
      const target=type==='weapon'?'weapons-list':type?'spare-defense':'equip-list';
      if(type)await act('#right-tabs [data-tab='+(type==='weapon'?'weapons':'defense')+']');
      assert.ok(await p.evaluate(id=>document.getElementById(id).innerText.includes(state.equip.at(-1).name),target),slug+' 획득 후 표시 누락');
      if(type)await act('#right-tabs [data-tab=equip]');
    }
    assert.equal(await p.evaluate(()=>state.equip.length),start+4);
    // 방어 탭에서 새 갑옷으로 바꿔도 앞서 획득한 여벌을 잃지 않는다.
    await act('#right-tabs [data-tab=defense]');
    await act('#armor-card [onclick="openArmorBrowse()"]');
    if(mobile)await act('.gear-filter');
    await search('leather armor');
    await act('#modal-options .opt-row');
    await act(mobile?'.gear-action':'#modal-detail .btn-give');
    assert.ok(await p.$eval('#spare-defense',el=>el.innerText.includes('비늘 갑옷')));
    assert.equal(await p.evaluate(()=>state.equip.filter(e=>e._type==='armor'&&e._equipped).length),1);
    if(mobile){
      for(const [type,q,slug] of [['shield','강철 방패','steel-shield'],['weapon','롱소드','longsword']]){
        if(type==='weapon')await act('#right-tabs [data-tab=weapons]');
        await act(type==='weapon'?'[onclick="openWeaponBrowse()"]':'[onclick="openShieldBrowse()"]');
        await act('.gear-filter');
        await search(q);
        await act(row(slug));
        await act('[data-cat=magic]');
        assert.equal(await p.$(row(slug)),null);
        assert.ok(await p.$eval('.gear-action',b=>b.disabled));
        await act('[data-cat=all]');
        await act(row(slug));
        await visible('.mobile-choice');
        assert.equal(await p.$('.mobile-choice .btn-give'),null);
        assert.ok(await p.$eval('.gear-action',b=>b.getBoundingClientRect().bottom<=innerHeight));
        if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+width+'-pick-'+type+'.png'});
        const money=await p.evaluate(()=>getCurrencyTotalCp());
        await act(type==='weapon'?'.gear-action:last-of-type':'.gear-action');
        assert.equal(await p.evaluate(()=>state.equip.at(-1)._data.id),slug);
        if(type==='shield')assert.ok(await p.evaluate(()=>state.equip.at(-1)._equipped));
        assert.equal(await p.evaluate(()=>getCurrencyTotalCp()),money-(type==='weapon'?100:0));
        await act(type==='weapon'?'[onclick="openWeaponBrowse()"]':'[onclick="openShieldBrowse()"]');
        await act('#gear-cat-tabs button:nth-child(4)');
        await visible('#ce-name');
        await p.type('#ce-name','Test-'+type);
        await act('#custom-create-overlay [onclick="_addCustomEquip()"]');
        assert.deepEqual(await p.evaluate(()=>{const e=state.equip.at(-1);return [e._type,e.name]}),[type,'Test-'+type]);
        if(type==='shield')assert.ok(await p.evaluate(()=>state.equip.at(-1)._equipped));
      }
    }
    assert.deepEqual(errors,[]);
    console.log(width,'장비 탭 한글·영문 검색, 상세, 획득, 소지품 표시 통과');
    await p.close();
  }
}finally{await b.close()}
