// 내보내기 파일 여러 개를 복사본 Foundry(30002)에 한 번 로그인으로 가져와 보고, 만든 캐릭터는 지운다.
//   재주(누가 줬는지)·선택의 답·시전 항목과 주문·맞추지 못한 것을 찍는다. 수치 대조는 oracle_batch.mjs 가 한다.
// 사용: node import_check.mjs [a.json b.json …]   (인자가 없으면 <작업 폴더>/export_cases/*.json)
//   시험 서버는 foundry/up.zsh 로 먼저 켜고, 끝나면 바로 foundry/down.zsh
import {pp,WORK} from './lib.mjs'; import fs from 'fs'; import path from 'path';
const DIR=path.join(WORK,'export_cases');
const files=process.argv.length>2?process.argv.slice(2):fs.readdirSync(DIR).filter(f=>f.endsWith('.json')).sort().map(f=>path.join(DIR,f));
const b=await pp.connect({browserURL:'http://127.0.0.1:9333',defaultViewport:{width:1400,height:900},protocolTimeout:300000});
const p=await b.newPage(); const log=[]; p.on('pageerror',e=>log.push('PAGEERR '+e.message.slice(0,200)));
await p.goto('http://localhost:30002/join',{waitUntil:'domcontentloaded'}); await p.waitForSelector('[name=userId]'); await new Promise(r=>setTimeout(r,1500));
await p.evaluate(()=>{const e=document.querySelector('[name=userId]'); const x=[...e.options].find(v=>v.textContent.trim()==='Gamemaster'); e.value=x.value; e.dispatchEvent(new Event('change',{bubbles:true}));});
await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded',timeout:180000}),p.evaluate(()=>document.querySelector('button[name=join]').click())]);
await p.waitForFunction(()=>globalThis.game?.ready===true,{timeout:300000});
await p.evaluate(()=>game.settings.set('core','maxFPS',10));
// 빌드가 답하지 않은 선택은 창으로 묻는다. 창 없는 크롬에서는 멈추므로 첫 선택지로 답하고 적어 둔다 (oracle_batch.mjs 와 같은 방식)
await p.evaluate(()=>{ window.__prompts=[]; Hooks.on('renderApplicationV2',(app)=>{ if(!Array.isArray(app.choices)||typeof app.resolveSelection!=='function') return; if(app.__auto) return; app.__auto=true;
  const pick=app.choices[0]??null; window.__prompts.push({item:app.item?.name,prompt:app.prompt,n:app.choices.length,picked:pick?String(pick.label??pick.value):null});
  app.selection=pick; setTimeout(()=>app.close(),0); }); });
for(const f of files){
  const build=JSON.parse(fs.readFileSync(f,'utf8')); const t0=Date.now();
  const res=await p.evaluate(async(json)=>{
    const out={};
    try{
      const api=game.modules.get('pathmuncher').api;
      const actor=await Actor.create({name:'exp-'+Date.now(),type:'character'});
      const pm=new api.Pathmuncher(actor,{});
      pm.source=api.Pathmuncher.getBuildFromJson(json);
      window.__prompts.length=0; const T=(ms)=>new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout '+ms)),ms));
      out.processed=await Promise.race([pm.processCharacter(),T(70000)]);
      await pm.updateActor({});
      await new Promise(r=>setTimeout(r,1500));
      const a=game.actors.get(actor.id); const s=a.system;
      out.feats=a.items.filter(i=>i.type==='feat'&&i.system.category!=='classfeature'&&i.system.category!=='ancestryfeature').map(i=>(i.slug||i.name)+'@'+i.system.level?.value+(i.flags?.pf2e?.grantedBy?'←'+(a.items.get(i.flags.pf2e.grantedBy.id)?.slug||'?'):'')+(i.system.location?' ['+i.system.location+']':'')).sort();
      out.selections=a.items.filter(i=>i.flags?.pf2e?.rulesSelections&&Object.keys(i.flags.pf2e.rulesSelections).length&&['feat','heritage'].includes(i.type)&&i.system.category!=='classfeature').map(i=>(i.slug||i.name)+':'+JSON.stringify(i.flags.pf2e.rulesSelections));
      out.casting=a.items.filter(i=>i.type==='spellcastingEntry').map(e=>e.name+' ['+e.system.tradition.value+'/'+e.system.prepared.value+'/'+e.system.ability.value+'/r'+e.system.proficiency.value+'] dc'+(e.statistic?.dc?.value)+' atk'+(e.statistic?.check?.mod)+' : '+a.items.filter(x=>x.type==='spell'&&x.system.location?.value===e.id).map(x=>x.slug+'(r'+x.rank+(x.system.location.uses?' '+x.system.location.uses.value+'/'+x.system.location.uses.max:'')+')').join(', '));
      out.stats={hp:s.attributes.hp.max, ac:s.attributes.ac.value, fort:s.saves.fortitude.value, ref:s.saves.reflex.value, will:s.saves.will.value, perception:s.perception.mod};
      out.actions=a.items.filter(i=>i.type==='action').map(i=>i.slug).slice(0,12);
      try{ out.unmatched=pm.getUnmatchedSpecials?.(); }catch(e){}
      try{ const rep=pm.getImportReport?.(); out.report=JSON.stringify(rep).slice(0,900);}catch(e){out.reportErr=e.message}
      out.prompts=window.__prompts.slice();
      await a.delete();
    }catch(e){ out.error=e.message+' | '+(e.stack||'').split('\n').slice(0,4).join(' | '); }
    return out;
  },build);
  console.log('##',f.split('/').pop(),Date.now()-t0,'ms'); console.log(JSON.stringify(res,null,1));
}
console.log(log.slice(0,5).join('\n'));
await p.close(); await b.disconnect();
