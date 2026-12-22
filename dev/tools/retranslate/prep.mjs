import fs from 'fs';
const PF=(await import('/tmp/PF2e-publish/dev/cs_pf2e.js')).default;
for(const c of ['conditions','actions','spells','feats','equipment','heritages','ancestries','backgrounds','deities','classes','effects']){try{await PF.loadCategory(c)}catch(e){}}
const S=['Pathfinder Player Core','Pathfinder Player Core 2'];
const d=JSON.parse(fs.readFileSync('/tmp/PF2e-publish/dev/data/store/feats.json','utf8')).filter(x=>S.includes(x.system.publication?.title)&&(x.system.category==='general'||(x.system.category==='skill'&&x.system.level.value===1)));
d.sort((a,b)=>a.name_en<b.name_en?-1:1);
let o='';
for(const x of d){o+=`#${x._id} ${x.name_en} | ${x.name_ko}\n`+PF.bakeEntityLinks(x._desc_en).replace(/<\/p>\s*<p>/g,'\n').replace(/<\/?p>/g,'').replace(/<\/?strong>/g,'*').replace(/\n+/g,'\n').trim()+'\n'}
fs.writeFileSync(process.argv[2],o);console.log(d.length,o.length)
