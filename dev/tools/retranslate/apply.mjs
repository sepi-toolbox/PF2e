// node apply.mjs <en.txt> <ko.txt> <cat> [--write]
import fs from 'fs';
const [,,EN,KO,cat,w]=process.argv, fp=`/tmp/PF2e-publish/dev/data/store/${cat}.json`;
const C={a:'actions',c:'conditions',f:'feats',s:'spells',e:'equipment',h:'heritages',n:'ancestries',x:'effects',d:'deities',k:'classes',b:'backgrounds'};
const sp=t=>Object.fromEntries(t.split(/^#(?=[A-Za-z0-9]{16}\b)/m).slice(1).map(s=>[s.slice(0,16),s.slice(s.indexOf('\n')+1).trim()]));
const en=sp(fs.readFileSync(EN,'utf8')),ko=sp(fs.readFileSync(KO,'utf8'));
const strong=s=>s.replace(/\*([^*\n<]+)\*/g,'<strong>$1</strong>');
const html=t=>t.split('\n').map(l=>l==='---'?'<hr />':l.startsWith('<')?strong2(l):`<p>${strong(l)}</p>`).join('\n');
const strong2=l=>l.replace(/(<li>)\*([^*<]+)\*/g,'$1<strong>$2</strong>');
const link=t=>t.replace(/\{([a-z]):([a-z0-9-]+)(?:\|(\d+))?\}/g,(m,c,s,n)=>`@link[${C[c]}.${s}]`+(n?`{${n}}`:''));
const L=s=>[...new Set([...s.matchAll(/@link\[([^\]]+)\]/g)].map(m=>m[1]))].sort().join();
const N=s=>[...new Set(s.replace(/@UUID\[[^\]]*\]|@link\[[^\]]*\]/g,'').match(/\d+/g)||[])].sort().join();
const raw=fs.readFileSync(fp,'utf8'),j=JSON.parse(raw);const nl=raw.endsWith('\n')?'\n':'';
if(JSON.stringify(j)+nl!==raw)throw'format';
const by=Object.fromEntries(j.map(d=>[d._id,d]));let n=0;
for(const id in en)if(!ko[id])console.log('누락',id);
for(const id in ko){const d=by[id];if(!d||!en[id]){console.log('모름',id);continue}
 const h=html(link(ko[id]));
 if(L(en[id])!==L(h))console.log('링크',d.name_en,L(en[id]),'|',L(h));
 if(N(en[id])!==N(h))console.log('숫자',d.name_en,N(en[id]),'|',N(h));
 if(/\{[a-z]:|\*[^*]+\*/.test(h))console.log('표기',d.name_en);
 d._desc_ko=h;n++}
console.log('적용',n);if(w){fs.writeFileSync(fp,JSON.stringify(j)+nl)}
