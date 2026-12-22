import fs from 'fs';const PF=(await import('/tmp/PF2e-publish/dev/cs_pf2e.js')).default;
for(const c of ['conditions','actions','spells','feats','equipment']){await PF.loadCategory(c)}
const ids=[...fs.readFileSync(process.argv[2],'utf8').matchAll(/^#(\w{16})/gm)].map(m=>m[1]);
const by=Object.fromEntries(JSON.parse(fs.readFileSync('/tmp/PF2e-publish/dev/data/store/'+(process.argv[4]||'feats')+'.json','utf8')).map(d=>[d._id,d]));
let h='';for(const i of ids){const d=by[i];const r=PF.enrichDesc(d._desc_ko);if(/@link|@UUID|undefined|\{/.test(r))console.log('미해결',d.name_en,r.match(/.{20}(@link|@UUID|undefined|\{).{40}/)?.[0]);h+=`<h3>${d.name_ko} <small>${d.name_en}</small></h3>${r}`}
const css=fs.readFileSync('/tmp/PF2e-publish/dev/index.html','utf8').match(/<style[\s\S]*?<\/style>/g).join('');
fs.writeFileSync(process.argv[3]+'.html',`<meta charset=utf8>${css}<style>html,body{background:#f3e9d2!important;overflow:visible!important;height:auto!important;display:block!important}main{columns:3;padding:16px;font-size:13px;line-height:1.55}</style><main>${h}</main>`);
fs.writeFileSync(process.argv[3]+'.txt',h.replace(/<[^>]+>/g,''));
