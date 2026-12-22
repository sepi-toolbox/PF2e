import fs from 'fs'; import path from 'path'; const DEV='/tmp/PF2e-publish/dev';
const PF=(await import(DEV+'/cs_pf2e.js')).default;
const CATS=['conditions','actions','spells','feats','equipment','heritages','ancestries','backgrounds','deities','classes','effects'];
for(const c of CATS){try{await PF.loadCategory(c)}catch(e){}}
const K={actions:'a',conditions:'c',feats:'f',spells:'s',equipment:'e',effects:'x',heritages:'h',ancestries:'n',deities:'d',classes:'k',backgrounds:'b'};
const conv=t=>t.replace(/@link\[([a-z]+)\.([a-z0-9-]+)\](?:\{([^}]*)\})?/g,(m,c,s,l)=>`{${K[c]}:${s}`+(/\d+$/.test(l||'')?'|'+l.match(/\d+$/)[0]:'')+'}').replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g,'‹$1›').replace(/<\/p>\s*<p>/g,'\n').replace(/<\/?p>/g,'\n').replace(/<\/?strong>/g,'*').replace(/<hr\s*\/?>/g,'\n---\n').replace(/\n\s*\n+/g,'\n').trim();
const done=new Set();for(const f of fs.readdirSync(DEV+'/tools/retranslate/done'))for(const m of fs.readFileSync(DEV+'/tools/retranslate/done/'+f,'utf8').matchAll(/^#(\w{16})/gm))done.add(m[1]);
const out=[];const enSeen=new Set();
for(const c of ['actions','conditions','spells','feats','equipment','heritages']){const all=JSON.parse(fs.readFileSync(`${DEV}/data/store/${c}.json`,'utf8'));
 for(const d of all){if(!done.has(d._id)||!d._desc_en||!d._desc_ko)continue;out.push([d.name_en,conv(PF.bakeEntityLinks(d._desc_en)),conv(d._desc_ko)]);}}
fs.writeFileSync('/tmp/pf-retranslate/tm.json',JSON.stringify(out));console.log(out.length);
