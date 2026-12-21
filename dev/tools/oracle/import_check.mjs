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
await p.evaluate(async()=>{ for(const a of game.actors.filter(a=>/^exp-\d+/.test(a.name))) await a.delete(); });   // 지난번에 남은 시험 캐릭터
// 빌드가 답하지 않은 선택은 창으로 묻는다. 창 없는 크롬에서는 멈추므로 첫 선택지로 답하고 적어 둔다 (oracle_batch.mjs 와 같은 방식)
await p.evaluate(()=>{ window.__prompts=[]; Hooks.on('renderApplicationV2',(app)=>{ if(!Array.isArray(app.choices)||typeof app.resolveSelection!=='function') return; if(app.__auto) return; app.__auto=true;
  const pick=app.choices[0]??null; window.__prompts.push({item:app.item?.name,prompt:app.prompt,n:app.choices.length,picked:pick?String(pick.label??pick.value):null});
  app.selection=pick; setTimeout(()=>app.close(),0); }); });
for(const f of files){
  const build=JSON.parse(fs.readFileSync(f,'utf8')); const t0=Date.now();
  const ef=f.replace(/\.json$/,'.expect'); const expect=fs.existsSync(ef)?JSON.parse(fs.readFileSync(ef,'utf8')):[];
  const res=await p.evaluate(async(json,expect)=>{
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
      // 앱에서 답한 선택이 가져온 쪽에서도 같은 답인가 (item.flag = 값)
      const norm=v=>{ if(v==null) return null; if(typeof v==='object') return JSON.stringify(v); const s=String(v); const d=s.startsWith('Compendium.')?fromUuidSync(s):null; return d?(d.system?.slug||d.slug||game.pf2e.system.sluggify(d.name)):s; };
      out.answers=expect.map(e=>{ const its=a.items.filter(i=>(i.slug||i.system.slug)===e.item); const got=its.map(i=>norm(i.flags?.pf2e?.rulesSelections?.[e.flag])).filter(v=>v!=null); const asks=its.some(i=>(i.system.rules||[]).some(r=>r.key==='ChoiceSet'&&(r.flag||game.pf2e.system.sluggify(i.slug||i.name,{camel:'dromedary'}))===e.flag))||got.length>0;
        if(its.length&&!asks) return '– '+e.item+'.'+e.flag+' (Foundry에는 이 선택이 없음: 앱의 보충 규칙)';
        return (got.includes(e.value)?'✓ ':'✗ ')+e.item+'.'+e.flag+' = '+e.value+(got.includes(e.value)?'':' (가져온 쪽: '+(its.length?(got.join(',')||'답 없음'):'항목 없음')+')'); });
      // 제조법·보관 용기·사역마
      out.formulas=(s.crafting?.formulas||[]).map(x=>fromUuidSync(x.uuid)?.name||x.uuid);
      out.containers=a.items.filter(i=>i.type==='backpack').map(c=>c.name+' ← '+a.items.filter(i=>i.system.containerId===c.id).map(i=>i.name+'×'+i.quantity).join(', '));
      out.loose=a.items.filter(i=>['equipment','consumable','weapon','armor','shield','treasure'].includes(i.type)&&!i.system.containerId).map(i=>i.name+'×'+i.quantity+(i.isEquipped?'':'')+(i.system.equipped?.carryType==='worn'&&i.system.equipped?.inSlot?' [착용]':'')).join(', ');
      if(((json.build||json).familiars||[]).length){ const shop=new api.PetShop({type:'familiar',parent:a,pathbuilderJson:pm.source}); await Promise.race([(async()=>{ await shop.processPets(); await shop.addPetEffects(); })(),T(40000)]);
        out.familiars=game.actors.filter(x=>x.type==='familiar'&&x.system.master?.id===a.id).map(x=>x.name+' : '+x.items.map(i=>i.name).join(', ')); out.familiarUnmatched=shop.unmatched.map(u=>u.pbName);
        for(const x of game.actors.filter(x=>x.type==='familiar'&&x.system.master?.id===a.id)) await x.delete(); }
      await a.delete();
    }catch(e){ out.error=e.message+' | '+(e.stack||'').split('\n').slice(0,4).join(' | '); }
    return out;
  },build,expect);
  console.log('##',f.split('/').pop(),Date.now()-t0,'ms'); console.log(JSON.stringify(res,null,1));
}
console.log(log.slice(0,5).join('\n'));
await p.close(); await b.disconnect();
