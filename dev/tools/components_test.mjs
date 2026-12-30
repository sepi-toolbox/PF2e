// PF_PORT 로컬 개발판에서 node tools/components_test.mjs
import { launch, PORT } from './oracle/lib.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser = await launch();
try {
  for (const width of [1360,390,320]) {
    const p = await browser.newPage(), mobile = width <= 900;
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('dialog',d=>d.accept());
    await p.setViewport({width,height:mobile?790:800,isMobile:mobile,hasTouch:mobile});
    await p.goto('http://localhost:'+PORT+'/index.html',{waitUntil:'domcontentloaded'});
    const click = async selector => {
      await p.waitForSelector(selector,{visible:true, timeout:5000});
      // 보이기만 해서는 모자라다. 로딩 화면이 위를 덮고 있으면 누른 것이 로딩 화면으로 간다
      await p.waitForFunction(q=>{const e=document.querySelector(q);if(!e)return false;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!t&&(e===t||e.contains(t));},{timeout:30000},selector);
      await (mobile ? p.tap(selector) : p.click(selector));
    };
    async function inspect(label) {
      const result=await p.evaluate(()=>({
        glyphs:[...new Set(document.body.innerText.match(/[\p{Extended_Pictographic}\uFE0F]/gu))],
        broken:[...document.querySelectorAll('pf-icon')].filter(el=>!el.querySelector('svg path')).map(el=>el.getAttribute('name')),
        markup:document.body.innerText.includes('<pf-icon'),
        overflow:document.documentElement.scrollWidth>innerWidth+1
      }));
      assert.deepEqual(result,{glyphs:[],broken:[],markup:false,overflow:false},label+' '+JSON.stringify(result));
      if(process.env.SHOTS) {
        fs.mkdirSync(process.env.SHOTS,{recursive:true});
        await new Promise(resolve=>setTimeout(resolve,260));
        await p.screenshot({path:process.env.SHOTS+'/'+width+label+'.png'});
      }
    }
    await p.evaluate(()=>document.fonts.ready);
    await inspect('lobby');
    await click('#mode-select .mode-card:not(#gm-mode-card)');
    await p.waitForFunction(()=>catalogsReady() && _loadComplete,{timeout:120000});
    await p.waitForSelector('#growth-plan .growth-slot',{visible:true});
    await inspect('new');
    assert.ok(await p.$$eval('#right-tabs .tab',tabs=>tabs.length>0 &&
      tabs.every(tab=>tab.querySelectorAll('pf-icon svg path').length===2)), '탭 아이콘 두 색상 경로 누락');
    if(!mobile) {
      await p.focus('#growth-plan .growth-slot-body');
      await p.keyboard.press('Enter');
      await click('#modal-overlay .btn-cancel');
    }
    const tabs = await p.$$eval('#right-tabs button',buttons=>buttons.filter(b=>b.offsetWidth).map(b=>b.dataset.tab));
    for (const tab of tabs) {
      await click('#right-tabs [data-tab="'+tab+'"]');
      await inspect(tab);
    }
    await click('#hdr-gear');
    assert.equal(await p.$eval('#hdr-gear pf-icon',e=>e.getAttribute('name')),'close');
    await inspect('menu');
    await click('#hdr-gear');
    assert.equal(await p.$eval('#hdr-gear pf-icon',e=>e.getAttribute('name')),mobile?'menu':'settings');
    await p.evaluate(()=>openFeatChoiceModal('ancestry',0,{label:'기술 선택',type:'skill_multi',count:2}));
    const first='#modal-options button.pf-multi-row:first-child',second='#modal-options button.pf-multi-row:nth-child(2)';
    const disabled=()=>p.$eval('#skill-multi-confirm',e=>e.disabled);
    await click(first);
    assert.ok(await disabled());
    await click(second);
    assert.ok(!await disabled());
    await inspect('multi');
    await click(first);
    assert.equal(await p.$eval(first,e=>e.getAttribute('aria-pressed')),'false');
    assert.ok(await disabled());
    await click('#modal-overlay .btn-cancel');
    assert.deepEqual(errors,[]);
    console.log(width,tabs.length,'탭 / 아이콘, 메뉴, 다중 선택 통과');
    await p.close();
  }
} finally { await browser.close(); }
