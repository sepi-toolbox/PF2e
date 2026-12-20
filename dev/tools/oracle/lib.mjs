// 지금 앱(dev/index.html)을 창 없는 크롬으로 여는 공용 부분
import {createRequire} from 'module';
import os from 'os'; import path from 'path'; import {fileURLToPath} from 'url';
export const HERE=path.dirname(fileURLToPath(import.meta.url));
export const WORK=process.env.ORACLE_WORK||path.join(os.tmpdir(),'pf-oracle');
export const NODE_LIBS=process.env.NODE_LIBS||path.join(os.homedir(),'dungeonforge')+'/';
export const PORT=process.env.PF_PORT||'8899';
const r=createRequire(NODE_LIBS); export const pp=r('puppeteer-core');
export async function launch(){ return pp.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:'new',args:['--mute-audio','--no-first-run','--window-size=1300,900'],defaultViewport:{width:1300,height:900},protocolTimeout:240000}); }
export async function openPage(b,query=''){
  const p=await b.newPage(); const log=[];
  p.on('pageerror',e=>log.push('PAGEERR '+String(e.message).slice(0,300)));
  p.on('console',m=>{ if(m.type()==='error') log.push('CONSOLE '+m.text().slice(0,200)); });
  p.on('dialog',d=>d.accept().catch(()=>{}));
  await p.goto('http://localhost:'+PORT+'/index.html'+query,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof catalogsReady==='function',{timeout:60000});
  await p.evaluate(()=>{ try{selectMode('player')}catch(e){} });
  await p.waitForFunction(()=>{try{return catalogsReady()&&typeof _loadComplete!=='undefined'&&_loadComplete}catch(e){return false}},{timeout:120000}).catch(()=>log.push('WAIT catalogs/_loadComplete timeout'));
  await new Promise(r=>setTimeout(r,1500));
  return {b,p,log};
}
export async function open(query=''){ const b=await launch(); return openPage(b,query); }
