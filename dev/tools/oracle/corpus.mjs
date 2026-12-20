// 표본 캐릭터 묶음을 지금 앱에서 만들어 <작업 폴더>/corpus/<id>.json 으로 저장한다. 먼저 serve.zsh 로 dev를 서빙한다.
// 사용: node corpus.mjs [레벨목록=1,5,10,15,20] [클래스 필터]
import {launch,openPage,WORK,HERE} from './lib.mjs'; import fs from 'fs'; import path from 'path';
const LEVELS=(process.argv[2]||'1,5,10,15,20').split(',').map(Number); const ONLY=process.argv[3]?process.argv[3].split(','):null;
const C=[
 ['alchemist','goblin','herbalist',{armor:'leather-armor',weapons:['dagger']}],
 ['barbarian','orc','gladiator',{armor:'hide-armor',weapons:['greataxe']}],
 ['bard','halfling','entertainer',{armor:'leather-armor',weapons:['rapier']}],
 ['champion','hobgoblin','guard',{armor:'chain-mail',shield:'steel-shield',weapons:['longsword'],deity:'sarenrae',sanct:'holy',sub:'justice'}],
 ['cleric','dwarf','acolyte',{armor:'leather-armor',weapons:['scimitar'],deity:'sarenrae',font:'heal',sanct:'holy'}],
 ['druid','leshy','herbalist',{armor:'hide-armor',weapons:['staff']}],
 ['fighter','human','warrior',{armor:'scale-mail',shield:'steel-shield',weapons:['longsword']}],
 ['investigator','ratfolk','detective',{armor:'leather-armor',weapons:['rapier']}],
 ['monk','catfolk','martial-disciple',{weapons:[]}],
 ['oracle','tengu','farmhand',{armor:'leather-armor',weapons:['dagger']}],
 ['ranger','elf','hunter',{armor:'leather-armor',weapons:['longbow','shortsword']}],
 ['rogue','kobold','criminal',{armor:'leather-armor',weapons:['shortsword']}],
 ['sorcerer','gnome','charlatan',{weapons:['dagger']}],
 ['swashbuckler','tripkee','sailor',{armor:'leather-armor',weapons:['rapier']}],
 ['witch','kholo','scout',{weapons:['staff']}],
 ['wizard','lizardfolk','miner',{weapons:['staff']}],
];
const OUT=path.join(WORK,'corpus'); fs.mkdirSync(OUT,{recursive:true});
const ab=fs.readFileSync(path.join(HERE,'ab.js'),'utf8'); const b=await launch(); const t0=Date.now(); const sum=[];
for(const L of LEVELS) for(const [cls,anc,bg,kit] of C){
  if(ONLY&&!ONLY.includes(cls)) continue;
  const id=`${cls}-${String(L).padStart(2,'0')}`; const cfg={id,cls,anc,her:'auto',bg,level:L,...kit};
  let out; const {p,log}=await openPage(b);
  try{ await p.evaluate(ab); out=await p.evaluate(c=>AB.build(c),cfg); }catch(e){ out={error:String(e.message).slice(0,400)}; }
  out.pageLog=log.slice(0,10); await p.close();
  fs.writeFileSync(path.join(OUT,`${id}.json`),JSON.stringify(out,null,1));
  sum.push(`${id} ${out.error?'ERR '+out.error:('hp'+out.stats.hp+' ac'+out.stats.ac+' feats'+out.picked.length+' her:'+out.her+' sub:'+(out.sub&&out.sub.id)+' notes:'+out.notes.length+' warn:'+(out.exp.warnings||[]).length+(out.exp.error?' EXPERR '+out.exp.error:'')+(log.length?' LOG'+log.length:''))}`);
  console.log(sum[sum.length-1]);
}
await b.close(); console.log('done',Math.round((Date.now()-t0)/1000)+'s');
