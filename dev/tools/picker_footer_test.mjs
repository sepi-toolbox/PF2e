// 로컬 개발 서버에서 node tools/picker_footer_test.mjs
import {launch, openPage, HERE} from './oracle/lib.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser=await launch();
try {
  for (const width of [390,1280,320]) {
    const {p,log}=await openPage(browser);
    const mobile=width<=900;
    await p.setViewport({width,height:width===320?568:760,isMobile:mobile,hasTouch:mobile});
    await p.waitForFunction(()=>typeof catalogsReady==='function');
    await p.evaluate(()=>selectMode('player'));
    await p.waitForFunction(()=>catalogsReady() && _loadComplete,{timeout:120000});
    const visible=s=>p.waitForSelector(s,{visible:true,timeout:4500});
    const act=async s=>{await visible(s);await (mobile?p.tap(s):p.click(s))};
    const tab=id=>act('#right-tabs [data-tab="'+id+'"]');
    const snap=async label=>{
      if(!process.env.SHOTS) return;
      fs.mkdirSync(process.env.SHOTS,{recursive:true});
      await p.screenshot({path:process.env.SHOTS+'/'+width+'-'+label+'.png'});
    };
    const confirm='#modal-overlay .modal-footer .btn-confirm';
    const cancel='#modal-overlay .modal-footer .btn-cancel';
    const deity='#about-deity .growth-slot';
    const ready=async(enabled=true)=>{
      await visible(confirm);
      assert.ok(await p.$eval(confirm,(b,enabled)=>{
        const box=b.getBoundingClientRect();
        return !b.disabled===enabled && box.bottom<=innerHeight+1 && box.right<=innerWidth+1 &&
          b.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
      },enabled),'확인 버튼이 보이고 선택 상태와 맞아야 함');
    };
    const initial=await p.evaluate(()=>state.deity);
    await tab('about');
    await act(deity);
    await ready(false);
    await p.type('#modal-search','sarenrae');
    await act('#modal-options [data-id="sarenrae"]');
    await ready();
    await snap('deity');
    assert.equal(await p.evaluate(()=>state.deity),initial);
    await act(cancel);
    assert.equal(await p.evaluate(()=>state.deity),initial);
    await act(deity);
    await act('#modal-options [data-id="sarenrae"]');
    await p.type('#modal-search','desna');
    await ready(false);
    await act('#modal-options [data-id="desna"]');
    await ready();
    await act(confirm);
    assert.equal(await p.evaluate(()=>state.deity),'desna');
    await act(deity);
    await ready();
    await act(cancel);
    console.log(width,'신격 검색·취소·필터 변경·확인·재열기 통과');
    if(mobile) await tab('growth');
    const slot=t=>'#growth-plan [onclick="openModal(\''+t+'\')"]';
    for (const t of ['ancestry','class','background']) {
      await act(slot(t));
      const row = '#modal-options .opt-row:not(.expanded):not(.selected)';
      await act(row);
      if (t==='background' && await p.$eval(confirm,b=>b.disabled)) {
        await ready(false);
        await act(row);
      }
      await ready();
      await snap(t);
      await act(confirm);
      await new Promise(r=>setTimeout(r,150));if(await p.$('#pf-confirm'))await p.evaluate(()=>document.querySelector('#pf-confirm .btn-confirm').click());   // 이미 고른 것을 바꾸면 뜨는 확인 창
      assert.ok(await p.evaluate(t=>!!state['selected'+t[0].toUpperCase()+t.slice(1)],t));
    }
    const load=async name=>p.evaluate(a=>PFImport.apply(a),JSON.parse(fs.readFileSync(HERE+'/actors/'+name+'.json','utf8')));
    await load('B-cleric');
    if(mobile) await tab('growth');
    await act('#growth-plan [onclick="openDoctrinePicker()"]');
    await act('#modal-options .choice-row');
    await ready();
    await act(confirm);
    assert.ok(await p.evaluate(()=>!!state.selectedSubclass));
    console.log(width,'빌드·교리 통과');
    await load('P-fighter-gear');
    await tab('defense');
    await act('#armor-card [onclick*="armorOptionsMenu"]');
    await ready();
    await p.waitForFunction(()=>!!_armorMatData);
    await act('.aopt-row .aopt-pick');
    await act('#modal-options [data-pk]');
    await act('#modal-detail .btn-give');
    await ready();
    await act(confirm);
    await act(mobile?'#sheet-vitals button[onclick="openConditionModal()"]':'.sheet-tools button:nth-child(2)');
    await act('#modal-options [data-condition="clumsy"]');
    await act('#pc-apply');
    await tab('equip');
    await act(mobile?'#mobile-equip-add button':'#gear-tools button');
    await p.type('#modal-search','rope');
    await act('#modal-options [data-gear="rope"]');
    await visible(mobile?'.mobile-choice':'#modal-detail .btn-give');
    await act('.pc-gear-picker .modal-footer button');
    // 재주를 이미 고른 직후의 상태를 만들고, 이어지는 선택부터 화면으로 검사한다.
    for(const type of ['ancestry_pick','weapon_pick','spell_cantrip','feat_pick','skill_multi']) {
      await p.evaluate(type=>{
        const idx=state.feats.general.push({name:'선택 검사',level:1})-1;
        openFeatChoiceModal('general',idx,{type,label:'추가 선택',count:2});
      },type);
      await ready(false);
      await act('#modal-options .opt-row');
      if(type==='skill_multi') await act('#modal-options .opt-row:nth-child(2)');
      await ready();
      if(type==='feat_pick') await act(cancel);
      else {
        await act(confirm);
        assert.ok(await p.evaluate(()=>state.feats.general.at(-1).choice),type);
      }
    }
    console.log(width,'재주 후속 선택 통과');
    assert.deepEqual(log.filter(s=>s.startsWith('PAGEERR')),[]);
    console.log(width,'갑옷 옵션·상태이상·장비 검색 통과');
    await p.close();
  }
}finally{await Promise.race([browser.close(),new Promise(r=>setTimeout(r,5000))]);browser.process()?.kill('SIGKILL')}
