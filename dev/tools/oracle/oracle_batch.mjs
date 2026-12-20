// 표본의 Pathbuilder 파일을 복사본 Foundry(30002)에 Pathmuncher로 넣고, Foundry가 계산한 수치를 <작업 폴더>/oracle/<id>.json 으로 저장.
// 사용: node oracle_batch.mjs <예산초> [id 목록 파일]   — 시험 서버는 foundry/up.zsh 로 먼저 켜고, 끝나면 바로 foundry/down.zsh
import {pp,WORK} from './lib.mjs'; import fs from 'fs'; import path from 'path';
const CORPUS=path.join(WORK,'corpus'), ORACLE=path.join(WORK,'oracle');
const BUDGET=(+process.argv[2]||480)*1000; const t0=Date.now();
let ids=fs.readdirSync(CORPUS).filter(f=>f.endsWith('.json')).map(f=>f.replace('.json',''));
ids.sort((a,b)=>(+a.slice(-2))-(+b.slice(-2))||a.localeCompare(b));
if(process.argv[3]) ids=fs.readFileSync(process.argv[3],'utf8').split(/\s+/).filter(Boolean);
fs.mkdirSync(ORACLE,{recursive:true});
const b=await pp.connect({browserURL:'http://127.0.0.1:9333',defaultViewport:{width:1400,height:900},protocolTimeout:600000});
const p=await b.newPage(); const plog=[]; p.on('pageerror',e=>plog.push('PAGEERR '+String(e.message).slice(0,200)));
await p.goto('http://localhost:30002/join',{waitUntil:'domcontentloaded'}); await p.waitForSelector('[name=userId]'); await new Promise(r=>setTimeout(r,1500));
await p.evaluate(()=>{const e=document.querySelector('[name=userId]'); const x=[...e.options].find(v=>v.textContent.trim()==='Gamemaster'); e.value=x.value; e.dispatchEvent(new Event('change',{bubbles:true}));});
await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded',timeout:180000}),p.evaluate(()=>document.querySelector('button[name=join]').click())]);
await p.waitForFunction(()=>globalThis.game?.ready===true,{timeout:300000});
await p.evaluate(()=>game.settings.set('core','maxFPS',10));
// 빌드가 답하지 않은 선택은 시스템이 창으로 묻는다. 창 없는 크롬에서는 멈추므로 첫 선택지로 답하고 기록한다.
await p.evaluate(()=>{ window.__prompts=[]; Hooks.on('renderApplicationV2',(app)=>{ if(!Array.isArray(app.choices)||typeof app.resolveSelection!=='function') return; if(app.__auto) return; app.__auto=true;
  const pick=app.choices[0]??null; window.__prompts.push({item:app.item?.name,slug:app.item?.slug,prompt:app.prompt,n:app.choices.length,options:app.choices.slice(0,14).map(c=>String(c.label??c.value)),picked:pick?String(pick.label??pick.value):null});
  app.selection=pick; setTimeout(()=>app.close(),0); }); });
console.log('ready',Math.round((Date.now()-t0)/1000)+'s', await p.evaluate(()=>({sys:game.system.version,pm:game.modules.get('pathmuncher')?.version,lang:game.i18n.lang,active:game.modules.filter(m=>m.active).map(m=>m.id)})));
let done=0;
for(const id of ids){
  if(Date.now()-t0>BUDGET){ console.log('예산 초과로 중단, 남은 것:',ids.length-done); break; }
  if(fs.existsSync(path.join(ORACLE,`${id}.json`))&&!process.argv[3]){ done++; continue; }
  const json=JSON.parse(fs.readFileSync(path.join(CORPUS,`${id}.json`),'utf8')).exp.json; const t1=Date.now();
  const res=await p.evaluate(async(json,id)=>{
    const out={id}; window.__prompts.length=0; const T=(ms)=>new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout '+ms)),ms));
    const safe=(f,d=null)=>{try{const v=f(); return v===undefined?d:v}catch(e){return d}};
    let actor=null;
    try{
      const api=game.modules.get('pathmuncher').api;
      actor=await Actor.create({name:id,type:'character'});
      const pm=new api.Pathmuncher(actor,{});
      pm.source=api.Pathmuncher.getBuildFromJson(json); out.sourceOk=!!pm.source;
      out.processed=await Promise.race([pm.processCharacter(),T(70000)]);
      await Promise.race([pm.updateActor({}),T(70000)]);
      await new Promise(r=>setTimeout(r,1200));
      const a=game.actors.get(actor.id); a.reset?.(); const s=a.system;
      const st={};
      st.level=safe(()=>a.level); st.hp=safe(()=>a.attributes.hp.max); st.ac=safe(()=>a.armorClass.value);
      st.fort=safe(()=>a.saves.fortitude.mod); st.ref=safe(()=>a.saves.reflex.mod); st.will=safe(()=>a.saves.will.mod);
      st.perception=safe(()=>a.perception.mod); st.classDC=safe(()=>a.classDC?.dc?.value ?? s.attributes.classDC?.value);
      st.speed=safe(()=>s.movement?.speeds?.land?.value ?? s.attributes.speed?.total ?? s.attributes.speed?.value);
      st.speeds=safe(()=>Object.fromEntries(Object.entries(s.movement?.speeds??{}).filter(([k,v])=>v&&v.value).map(([k,v])=>[k,v.value])),{});
      st.abilities=safe(()=>Object.fromEntries(Object.entries(s.abilities).map(([k,v])=>[k,v.mod])),{});
      st.skills={}; st.skillRanks={}; st.lores={};
      for(const [k,sk] of Object.entries(a.skills??{})){ if(sk.lore){ st.lores[sk.label||k]={mod:sk.mod,rank:sk.rank}; } else { st.skills[k]=sk.mod; st.skillRanks[k]=sk.rank; } }
      st.ranks={ fort:safe(()=>a.saves.fortitude.rank), ref:safe(()=>a.saves.reflex.rank), will:safe(()=>a.saves.will.rank), perception:safe(()=>a.perception.rank), classDC:safe(()=>a.classDC?.rank ?? s.proficiencies?.classDCs?.[s.details.class?.trait]?.rank),
        attacks:safe(()=>Object.fromEntries(Object.entries(s.proficiencies.attacks).filter(([k,v])=>v&&typeof v.rank==='number'&&v.rank>0).map(([k,v])=>[k,v.rank])),{}),
        defenses:safe(()=>Object.fromEntries(Object.entries(s.proficiencies.defenses).filter(([k,v])=>v&&typeof v.rank==='number').map(([k,v])=>[k,v.rank])),{}),
        spellcasting:safe(()=>s.proficiencies.spellcasting?.rank) };
      st.casting=safe(()=>a.spellcasting.contents.map(e=>({name:e.name,tradition:e.tradition,type:e.system?.prepared?.value,dc:e.statistic?.dc?.value,atk:e.statistic?.check?.mod,rank:e.statistic?.rank ?? e.rank,slots:Object.fromEntries(Object.entries(e.system?.slots??{}).filter(([k,v])=>v&&v.max).map(([k,v])=>[k.replace('slot',''),v.max]))})),[]);
      st.focus=safe(()=>s.resources.focus.max);
      st.resist=safe(()=>s.attributes.resistances.map(x=>x.type+':'+x.value),[]); st.weak=safe(()=>s.attributes.weaknesses.map(x=>x.type+':'+x.value),[]); st.immune=safe(()=>s.attributes.immunities.map(x=>x.type),[]);
      st.senses=safe(()=>s.perception.senses.map(x=>x.type+(x.acuity&&x.acuity!=='precise'?'('+x.acuity+')':'')+(x.range&&x.range!==Infinity?' '+x.range:'')),[]);
      st.languages=safe(()=>s.details.languages.value,[]); st.size=safe(()=>s.traits.size.value);
      st.strikes=[]; for(const x of (s.actions||[])){ let dmg=null; try{ dmg=await Promise.race([x.damage({getFormula:true}),T(3000)]); }catch(e){} st.strikes.push({slug:x.slug,name:x.item?.name||x.label,item:x.item?.slug,mod:x.totalModifier,dmg:String(dmg??''),ready:x.ready}); }
      st.breakdown={ac:safe(()=>a.armorClass.breakdown), hp:safe(()=>a.attributes.hp.breakdown), fort:safe(()=>a.saves.fortitude.check.breakdown), perception:safe(()=>a.perception.check?.breakdown)};
      st.bulk=safe(()=>({value:a.inventory.bulk.value.normal,light:a.inventory.bulk.value.light,max:a.inventory.bulk.max,enc:a.inventory.bulk.encumberedAfter}));
      out.stats=st;
      out.items=a.items.map(i=>i.type+':'+(i.slug||i.name)+(i.type==='feat'?'@'+(i.system.location??'')+'#'+(i.system.level?.taken??''):'')).sort();
      out.choices=safe(()=>a.items.filter(i=>i.flags?.pf2e?.rulesSelections&&Object.keys(i.flags.pf2e.rulesSelections).length).map(i=>(i.slug||i.name)+'='+JSON.stringify(i.flags.pf2e.rulesSelections)),[]);
      out.prompts=window.__prompts.slice(); out.bad=JSON.parse(JSON.stringify((pm.bad||[]).map(x=>({pbName:x.pbName,type:x.type}))));
      try{ const rep=pm.getImportReport?.(); out.report=JSON.parse(JSON.stringify(rep??null)); }catch(e){ out.reportErr=e.message; }
    }catch(e){ out.prompts=window.__prompts.slice(); out.error=e.message+' | '+String(e.stack||'').split('\n').slice(1,4).join(' | '); }
    try{ if(actor) await actor.delete(); }catch(e){}
    return out;
  },json,id).catch(e=>({id,error:'EVAL '+String(e.message).slice(0,300)}));
  res.ms=Date.now()-t1; fs.writeFileSync(path.join(ORACLE,`${id}.json`),JSON.stringify(res,null,1)); done++;
  console.log(id, res.error?('ERR '+res.error.slice(0,160)):('hp'+res.stats.hp+' ac'+res.stats.ac+' items'+res.items.length+' prompts'+(res.prompts||[]).length), res.ms+'ms');
}
console.log('총',Math.round((Date.now()-t0)/1000)+'s', plog.slice(0,5).join('\n'));
await p.close(); await b.disconnect();
