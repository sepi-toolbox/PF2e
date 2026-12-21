// 표본의 Pathbuilder 파일을 복사본 Foundry(30002)에 Pathmuncher로 넣고, Foundry의 「데이터 내보내기」와 같은 파일을 <작업 폴더>/actors/<id>.json 으로 저장.
//   Foundry → 패스포지 가져오기(cs_import.js)의 시험 자료다. 줄인 사본은 make_actor_fixtures.mjs 가 actors/ 에 만든다.
// 사용: node dump_actors.mjs <예산초> [--cases] [id …]   — 시험 서버는 foundry/up.zsh 로 먼저 켜고, 끝나면 바로 foundry/down.zsh
import {pp,WORK,HERE} from './lib.mjs'; import fs from 'fs'; import path from 'path';
const G=path.join(HERE,'golden'), OUT=path.join(WORK,'actors');
const BUDGET=(+process.argv[2]||560)*1000; const t0=Date.now();
// --cases: 표본 대신 export_cases.mjs 가 만든 파일(주문·룬·가방·선택 답이 든 경우)을 넣는다. 이때는 Foundry의 수치도 <이름>.check.json 으로 남긴다.
const CASES=process.argv.includes('--cases'), CDIR=path.join(WORK,'export_cases');
let ids=process.argv.slice(3).filter(a=>a!=='--cases'); if(!ids.length) ids=fs.readdirSync(CASES?CDIR:G).filter(f=>f.endsWith('.json')).map(f=>f.replace('.json',''));
ids.sort((a,b)=>(+a.slice(-2))-(+b.slice(-2))||a.localeCompare(b));
fs.mkdirSync(OUT,{recursive:true});
const b=await pp.connect({browserURL:'http://127.0.0.1:9333',defaultViewport:{width:1400,height:900},protocolTimeout:600000});
const p=await b.newPage(); const plog=[]; p.on('pageerror',e=>plog.push('PAGEERR '+String(e.message).slice(0,200)));
await p.goto('http://localhost:30002/join',{waitUntil:'domcontentloaded'}); await p.waitForSelector('[name=userId]'); await new Promise(r=>setTimeout(r,1500));
await p.evaluate(()=>{const e=document.querySelector('[name=userId]'); const x=[...e.options].find(v=>v.textContent.trim()==='Gamemaster'); e.value=x.value; e.dispatchEvent(new Event('change',{bubbles:true}));});
await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded',timeout:180000}),p.evaluate(()=>document.querySelector('button[name=join]').click())]);
await p.waitForFunction(()=>globalThis.game?.ready===true,{timeout:300000});
await p.evaluate(()=>game.settings.set('core','maxFPS',10));
// 빌드가 답하지 않은 선택은 첫 선택지로 답한다 (oracle_batch.mjs 와 같은 방식 — 정답지의 수치와 같은 캐릭터가 되게)
await p.evaluate(()=>{ window.__prompts=[]; Hooks.on('renderApplicationV2',(app)=>{ if(!Array.isArray(app.choices)||typeof app.resolveSelection!=='function') return; if(app.__auto) return; app.__auto=true;
  const pick=app.choices[0]??null; window.__prompts.push({item:app.item?.name,slug:app.item?.slug,prompt:app.prompt,picked:pick?String(pick.label??pick.value):null});
  app.selection=pick; setTimeout(()=>app.close(),0); }); });
console.log('ready',Math.round((Date.now()-t0)/1000)+'s', await p.evaluate(()=>({core:game.version,sys:game.system.version,pm:game.modules.get('pathmuncher')?.version})));
let done=0;
for(const id of ids){
  if(Date.now()-t0>BUDGET){ console.log('예산 초과로 중단, 남은 것:',ids.length-done); break; }
  if(fs.existsSync(path.join(OUT,`${id}.json`))){ done++; continue; }
  const json=CASES?JSON.parse(fs.readFileSync(path.join(CDIR,`${id}.json`),'utf8')):{success:true,build:JSON.parse(fs.readFileSync(path.join(G,`${id}.json`),'utf8')).build}; const t1=Date.now();
  const res=await p.evaluate(async(json,id)=>{
    const out={id}; window.__prompts.length=0; const T=(ms)=>new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout '+ms)),ms)); let actor=null;
    try{
      const api=game.modules.get('pathmuncher').api;
      actor=await Actor.create({name:id,type:'character'});
      const pm=new api.Pathmuncher(actor,{}); pm.source=api.Pathmuncher.getBuildFromJson(json);
      await Promise.race([pm.processCharacter(),T(70000)]); await Promise.race([pm.updateActor({}),T(70000)]);
      await new Promise(r=>setTimeout(r,1200));
      const a=game.actors.get(actor.id);
      // 시트의 「데이터 내보내기」가 쓰는 것과 같은 내용 (ClientDocument#exportToJSON)
      const data=a.toCompendium(null); data.flags=data.flags||{}; data.flags.exportSource={world:game.world.id,system:game.system.id,coreVersion:game.version,systemVersion:game.system.version};
      out.actor=JSON.parse(JSON.stringify(data)); out.prompts=window.__prompts.slice();
      const sy=a.system, sk={}; for(const k in a.skills) if(!a.skills[k].lore) sk[k]=a.skills[k].mod;
      out.check={hp:a.attributes.hp.max,ac:a.armorClass.value,items:a.items.size,fort:sy.saves.fortitude.value,ref:sy.saves.reflex.value,will:sy.saves.will.value,perception:sy.perception.mod,classDC:a.classDC?.dc?.value??null,skills:sk,
        casting:a.items.filter(i=>i.type==='spellcastingEntry').map(e=>({name:e.name,kind:e.system.prepared.value,tradition:e.system.tradition.value,dc:e.statistic?.dc?.value??null,atk:e.statistic?.check?.mod??null})),
        strikes:(sy.actions||[]).filter(x=>x.type==='strike'&&x.item&&x.item.type==='weapon'&&a.items.has(x.item.id)).map(x=>({slug:x.item.slug,hit:x.totalModifier}))};
    }catch(e){ out.error=e.message+' | '+String(e.stack||'').split('\n').slice(1,4).join(' | '); }
    try{ if(actor) await actor.delete(); }catch(e){}
    return out;
  },json,id).catch(e=>({id,error:'EVAL '+String(e.message).slice(0,300)}));
  if(!res.error){ fs.writeFileSync(path.join(OUT,`${id}.json`),JSON.stringify(res.actor)); if(CASES) fs.writeFileSync(path.join(OUT,`${id}.check.json`),JSON.stringify(res.check)); } done++;
  console.log(id, res.error?('ERR '+res.error.slice(0,160)):('hp'+res.check.hp+' ac'+res.check.ac+' items'+res.check.items+' '+Math.round(JSON.stringify(res.actor).length/1024)+'KB'), (Date.now()-t1)+'ms');
}
console.log('총',Math.round((Date.now()-t0)/1000)+'s', plog.slice(0,5).join('\n'));
await p.close(); await b.disconnect();
