// node tools/desktop_sheet_test.mjs (로컬 개발판 + 격리된 Chrome)
import {launch, openPage, HERE} from './oracle/lib.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const b=await launch();
const {p,log}=await openPage(b);
const dir=process.env.SHOTS;
if (dir) fs.mkdirSync(dir,{recursive:true});
const click=async s=>{await p.waitForSelector(s,{visible:true,timeout:4000}); await p.click(s);};
const tab=t=>click('#right-tabs [data-tab="'+t+'"]');
const shot=async name=>{
  if(!dir)return;
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  await p.screenshot({path:dir+'/'+name+'.png'});
};
const count=s=>p.$$eval(s,els=>els.length);
const input=async(s,v)=>p.$eval(s,(n,v)=>{n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}));},v);
const reload=()=>p.evaluate(()=>{
  const d=JSON.parse(JSON.stringify(collectData()));
  _resetSheetForSwitch();loadData(d);_rebuildAllUI();recalcAll();
});
const size=async width=>p.setViewport({width,height:850});
try{
  await size(1304);
  await p.evaluate(a=>PFImport.apply(a),JSON.parse(fs.readFileSync(HERE+'/actors/P-fighter-gear.json')));
  await tab('about');
  await input('#f-age','32');
  await input('#f-gender','여성');
  await input('#f-notes','원정 일지');
  await click('#language-list');
  await click('#modal-overlay .btn-cancel');
  await reload();
  await tab('about');
  assert.deepEqual(await p.evaluate(()=>[...['age','gender','notes'].map(k=>collectData().fields[k])]),['32','여성','원정 일지']);
  const rect=await p.evaluate(()=>['#char-portrait','#about-deity','#profile-langs'].map(s=>{const {top,bottom,left}=document.querySelector(s).getBoundingClientRect();return [top,bottom,left];}));
  assert.ok(Math.abs(rect[0][1]-rect[2][1])<3 && rect[2][2]===rect[1][2] && rect[0][2]<rect[2][2],JSON.stringify(rect));
  await shot('details');
  assert.equal(await count('#growth-plan-mobile'),0);
  console.log('정보 필드, 언어, 초상화 정렬, 저장본 복원 통과');
  await tab('actions');
  const all=await count('.pc-action');
  assert.ok(all>20);
  assert.equal(await count('.pc-action[open]'),0);
  assert.equal(await count('.pc-action[data-category=gear]'),1);
  await click('.pc-action summary');
  await p.waitForSelector('.pc-action[open] .cfb-desc',{visible:true,timeout:3000});
  await shot('expanded');
  await click('.pc-action summary');
  await click('#pc-action-groups [value=skill]');
  assert.equal(await count('.pc-action[data-category=skill]'),0);
  await click('#pc-action-costs [value=reaction]');
  assert.equal(await count('.pc-action[data-cost=reaction]'),0);
  await click('#reset-actions');
  await input('#action-search','shield block');
  assert.equal(await count('.pc-action'),1);
  await click('#reset-actions');
  assert.equal(await count('.pc-action'),all);
  await click('#sheet-effects-button');
  await shot('effects');
  await click('#sheet-effects-body .tg-card[onclick]');
  await click('#sheet-effects-dialog button');
  assert.equal(await count('#sheet-toggles .active'),1);
  await click('#sheet-toggles .active');
  assert.equal(await count('#sheet-toggles .active'),0);
  assert.equal(await count('#panel-actions.active'),1);
  console.log('검색, 장비 행동, 중복, 복합 필터, 효과 켜기·끄기와 탭 유지 통과');
  await tab('defense');
  const worn=()=>p.evaluate(()=>state.equip.filter(e=>e._equipped).map(e=>e.name));
  const prev=await worn();
  for (const [i,term] of [[1,'leather armor'],[2,'buckler']]){
    await click('#panel-defense .weapon-top-btns button:nth-child('+i+')');
    await input('#modal-search',term);
    await click('#modal-options .opt-row');
    await click('#modal-detail .btn-give');
    assert.deepEqual(await worn(),prev);
    assert.equal(await count('.spare-def-row'),i);
  }
  await shot('spares');
  console.log('여벌 갑옷과 방패 추가 시 현재 장비 보존 통과');
  for(const t of ['weapons','defense','feats','actions']) {
    await tab(t);
    const prints=await p.evaluate(()=>{
      const paper=[];
      const old=window.print;
      window.print=()=>{
        const a=document.querySelector('#sheet-paper');
        paper.push([a.textContent.trim().length,a.querySelectorAll('button').length]);
        window.dispatchEvent(new Event('afterprint'));
      };
      for(const n of document.querySelectorAll('#right-content .panel.active .sheet-command')) if(n.textContent==='인쇄')n.click();
      window.print=old;
      return paper;
    });
    assert.equal(prints.length,t==='feats'?2:1);
    assert.ok(prints.every(([size,buttons])=>size>30 && !buttons));
  }
  const lv=await p.evaluate(()=>getLevel()+1);
  const planned='#future-plan section[data-level="'+lv+'"] button.growth-slot-body:not([data-plan])';
  const live=()=>p.evaluate(()=>JSON.stringify([state.feats,state.growth,getLevel()]));
  const snapshot=await live();
  await click(planned);
  await click('#modal-options .opt-row');
  await click('#modal-overlay .btn-confirm');
  assert.equal(await live(),snapshot);
  assert.ok(await p.evaluate(l=>Object.keys(state.plannedFeats[l]).length===1,lv));
  await reload();
  await tab('feats');
  assert.equal(await count('#future-plan .filled'),1);
  await shot('build');
  await input('#f-level',String(lv));
  assert.equal(await count('#future-plan section[data-level=\"'+lv+'\"]'),0);
  assert.ok(await p.$eval('#growth-plan',n=>n.innerText.includes('확정 필요')));
  await click('#growth-plan [onclick^="growthPickFeat('+lv+',"]');
  assert.ok(await p.evaluate(l=>modalSelected?.id && modalSelected.id===Object.values(state.plannedFeats[l])[0].id,lv),'계획한 재주 자동 선택');
  await click('#modal-overlay .btn-confirm');
  assert.ok(await p.evaluate(l=>!Object.keys(state.plannedFeats[l] || {}).length,lv));
  console.log('탭별 인쇄 분리, 미래 재주 계획 저장·현재 시트 격리·레벨 도달 후 확정 통과');
  for(const w of [901,1024,1304,1600]) {
    await size(w);
    assert.ok(await p.$eval('#dice-fab pf-icon',n=>n.offsetWidth>0 && n.offsetHeight>0),'주사위 표시');
    assert.equal(await p.$eval('#sheet-caption',n=>n.offsetWidth),0,'상단 이름 중복 제거');
    const overs=await p.$$eval('.sheet-tools button,.attr-name',els=>els.filter(n=>n.offsetWidth && (n.scrollWidth>n.clientWidth+1||n.scrollHeight>n.clientHeight+1)).map(n=>[n.className,n.innerText,n.scrollWidth,n.clientWidth,n.scrollHeight,n.clientHeight]));
    assert.deepEqual(overs,[],w+' 상단 글자 '+JSON.stringify(overs));
    for (const t of ['weapons','defense','equip','spells','pets','about','feats','actions']){
      await tab(t);
      const bad=await p.evaluate(()=>{
        const els=document.querySelectorAll('#sheet-checks,#sheet-summary,#right-content,#right-tabs,#sidebar,#right-content .panel.active,#right-content .panel.active :is(.weapon-card-header,.action-checks,.wp-pill,.feat-card-header,.spell-header-bar,.weapon-top-btns,.sheet-command)');
        return [...els].filter(x=>x.clientWidth && x.scrollWidth>x.clientWidth+2).map(x=>x.id||x.className);
      });
      assert.deepEqual(bad,[],w+' '+t+' '+bad);
      if (w===901 && ['defense','actions','feats'].includes(t)) await shot('compact-'+t);
    }
  }
  assert.deepEqual(log.filter(x=>x.startsWith('PAGEERR')),[]);
  console.log('PC 너비 4개 × 8탭 통과');
} catch(e) {
  await shot('error');
  console.log(log.slice(-4),await p.evaluate(()=>[modalType,document.getElementById('modal-title').textContent]));
  throw e;
} finally {await b.close();}
