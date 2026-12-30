// 로컬 개발 서버에서 node tools/build_skill_test.mjs
import {launch,openPage} from './oracle/lib.mjs';
import assert from 'node:assert/strict';
const b=await launch();
try{
for(const width of [1280,390]){
 const {p,log}=await openPage(b);
 const mobile=width<900;
 await p.setViewport({width,height:800,isMobile:mobile,hasTouch:mobile});
 await p.waitForFunction(()=>typeof catalogsReady==='function');
 await p.evaluate(()=>selectMode('player'));
 await p.waitForFunction(()=>catalogsReady() && _loadComplete,{timeout:120000});
 const act=async sel=>{await p.waitForSelector(sel,{visible:true,timeout:4500});await (mobile?p.tap(sel):p.click(sel))};
 const pick=async name=>{
  assert.ok(await p.$$eval('#modal-options .opt-row-name',(els,name)=>{let target=els.find(el=>el.firstChild.textContent.trim()===name);if(target)target.dataset.test='me';return !!target},name),name);
  await act('#modal-options [data-test=me]');
  await act('#modal-overlay .picker-apply');
  await new Promise(r=>setTimeout(r,150));if(await p.$('#pf-confirm'))await p.evaluate(()=>document.querySelector('#pf-confirm .btn-confirm').click());   // 혈통을 바꾸면 뜨는 확인 창
 };
 const gear='#growth-plan [onclick="growthPickClassSkill(0)"]';
 if(mobile) await act('#right-tabs [data-tab=growth]');
 await act(`#growth-plan [onclick="openModal('ancestry')"]`);
 await pick('엘프');
 await act(`#growth-plan [onclick^="growthPickFeat(1,'ancestryFeat'"]`);
 await pick('엘프 지식');
 const checkLore=async()=>assert.ok(await p.$$eval('#lore-list .skill-row',els=>els.some(el=>el.innerText.includes('엘프 지식')&&el.innerText.includes('부여'))));
 if(mobile) await act('#right-tabs [data-tab=skills]');
 await checkLore();
 if(mobile) await act('#right-tabs [data-tab=growth]');
 console.log(width,'lore ok');
 const reload=(skill,old)=>p.evaluate((skill,old)=>{
  const d=JSON.parse(JSON.stringify(collectData()));
  d.classSkillChoices=[skill];
  d.coreChoices.fighter={fighterSkill:old};
  loadData(d);
  recalcAll();
  renderGrowthPlan();
  return [state.classSkillChoices[0],state.coreChoices.fighter?.fighterSkill??null];
 },skill,old);
 assert.deepEqual(await reload('stealth','stealth'),[null,null]);
 assert.ok(!await p.$$eval('#growth-plan .growth-core-choices',els=>els.some(e=>e.textContent.includes('파이터'))));
 assert.equal(await p.$eval(gear,e=>e.classList.contains('filled')),false);
 assert.equal(await p.$eval('#sk-prof-stealth',e=>e.value),'0');
 assert.deepEqual(await reload('athletics','stealth'),['athletics',null]);
 assert.deepEqual(await reload('acrobatics','athletics'),['athletics',null]);
 assert.ok(+await p.$eval('#sk-prof-athletics',e=>e.value)>=2);
 for(const [name,id] of [['곡예','acrobatics'],['운동','athletics']]){
  await act(gear);
  await pick(name);
  await p.evaluate(()=>{loadData(JSON.parse(JSON.stringify(collectData())));recalcAll();renderGrowthPlan()});
  assert.deepEqual(await p.evaluate(()=>state.classSkillChoices),[id]);
  assert.ok(+await p.$eval('#sk-prof-'+id,e=>e.value)>=2);
  assert.equal(await p.$eval(gear,e=>e.classList.contains('filled')),true);
  await checkLore();
  console.log(width,id,'reload ok');
 }
 assert.deepEqual(log.filter(l=>l.startsWith('PAGEERR')),[]);
 await p.close()
}
}finally{await b.close()}
