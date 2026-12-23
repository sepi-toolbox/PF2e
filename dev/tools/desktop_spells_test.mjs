// 로컬 시트와 기존 Foundry 표본으로 PC 주문 선택 → 시전 → 재로드 검증.
import fs from 'node:fs';
const touch=process.env.PF_TOUCH==='1';
import assert from 'node:assert/strict';
import {launch,openPage,HERE} from './oracle/lib.mjs';
const dir = process.env.SHOTS;
if (dir) fs.mkdirSync(dir,{recursive:true});
const browser = await launch();
const {p,log} = await openPage(browser);
const shot = async name => {
  if (!dir) return;
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  await p.screenshot({path:dir+'/'+name+'.png'});
};
const view = width => p.setViewport(touch?{width:width>900?390:width,height:844,hasTouch:true,isMobile:true}:{width,height:920});
const load = async name => {
  console.log(name);
  await p.evaluate(a=>PFImport.apply(a),JSON.parse(fs.readFileSync(HERE+'/actors/'+name+'.json')));
  await p.evaluate(()=>{switchTab('spells');document.querySelector('#right-content').scrollTop=0;});
};
const click = sel => touch?p.tap(sel):p.click(sel);
const count = sel => p.$$eval(sel,rows=>rows.length);
const active = () => p.$eval('.spell-subtab.active',t=>t.id || t.dataset.tab);
const rank = '#spell-ranks-container [data-rank="1"] ';
const option = slug => '.ps-choice[data-id="'+slug+'"] ';
const search = async text => p.$eval('#modal-search',(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));},text);
const saveLoad = ()=>p.evaluate(()=>{
  const data = JSON.parse(JSON.stringify(collectData()));
  _resetSheetForSwitch();loadData(data);_rebuildAllUI();recalcAll();renderSpells();switchTab('spells');
});
try {
  await view(1400);
  if(touch) {
    await p.waitForFunction(()=>typeof catalogsReady==='function');
    await p.evaluate(()=>selectMode('player'));
    await p.waitForFunction(()=>catalogsReady() && _loadComplete,{timeout:120000});
  }
  await load('bard-01');
  assert.equal(await active(),'spell-subtab-class');
  assert.equal(await count('#spells-cantrip .ps-pick'),5);
  assert.equal(await count(rank+'.ps-pip'),2);
  assert.equal(await count(rank+'.ps-cast:enabled'),1);
  await click(rank+'.ps-pick.empty');
  await search('so othe');
  await click(option('soothe')+'.ps-option');
  if(touch){
    await p.waitForSelector('.ps-choice.selected+.ps-preview',{visible:true,timeout:3000});
    await click(option('soothe')+'.ps-option');
    assert.ok(await p.$eval('.picker-apply',b=>b.disabled));
    await click(option('soothe')+'.ps-option');
  }
  await click('.picker-apply');
  assert.equal(await p.evaluate(()=>state.preparedSpells[1][0]),'soothe');
  await click(rank+'.ps-cast');
  assert.equal(await count(rank+'.ps-pip.spent'),1);
  if(touch) await p.$eval('#right-content',n=>n.scrollTop=0);
  await shot('bard');
  await click(rank+'.ps-cast');
  assert.equal(await count(rank+'.ps-cast:enabled'),0);
  await click(rank+'.ps-pip.spent');
  assert.equal(await count(rank+'.ps-cast:enabled'),2);
  if(!touch) await click('#spell-subtab-focus');
  else await p.waitForSelector('#spell-content-focus .ps-band',{visible:true,timeout:3000});
  await shot('focus');
  if(!touch) await click('#spell-subtab-ritual');
  else await p.waitForSelector('#spell-content-ritual .ps-band',{visible:true,timeout:3000});
  await load('Q-wizard-prep');
  assert.equal(await active(),'spell-subtab-class');
  assert.equal(await count(rank+'.ps-pip'),0);
  await click(rank+'.ps-cast');
  assert.equal(await count(rank+'.ps-line.spent'),1);
  await shot('wizard');
  await click(rank+'.ps-pick');
  await search('alarm');
  await click(option('alarm')+'.ps-option');
  await click(option('alarm')+'.ps-book');
  await click('#modal-overlay .btn-cancel');
  assert.equal(await p.evaluate(()=>state.preparedSpells[1][0]),'force-barrage');
  assert.ok(!await p.evaluate(()=>state.spellbookMarks?.wizard?.alarm));
  await click(rank+'.ps-pick');
  await click(option('alarm')+'.ps-option');
  await click(option('alarm')+'.ps-book');
  await shot('picker');
  await click('.picker-apply');
  await saveLoad();
  assert.equal(await p.evaluate(()=>state.preparedSpells[1][0]),'alarm');
  assert.ok(await p.evaluate(()=>state.spellbookMarks?.wizard?.alarm));
  assert.equal(await count(rank+'.ps-line.spent'),1);
  await click(rank+'.ps-cast');
  assert.equal(await count(rank+'.ps-line.spent'),0);
  await click(rank+'.ps-pick');
  await click('.ps-clear');
  assert.equal(await p.evaluate(()=>state.preparedSpells[1][0]),null);
  await click(rank+'.ps-line:last-child .ps-pick');
  assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.ps-choice')].every(n=>_wizardCurriculumSet().has(n.dataset.id))));
  await click('#modal-overlay .btn-cancel');
  await load('S-cleric-prep');
  if(!touch) await click('#spell-subtab-font');
  assert.equal(await count('#divine-font-body .ps-line'),await p.evaluate(()=>getDivineFontSlots()));
  await click('#divine-font-body .ps-cast');
  assert.equal(await p.evaluate(()=>state.divineFontUsed),1);
  assert.equal(await count('#divine-font-body .ps-line.spent'),1);
  assert.equal(await count(rank+'.spent'),0);
  await shot('font');
  // 인쇄 대화상자를 띄우지 않고 실제 인쇄 직전 DOM을 검사한다.
  const printed = await p.evaluate(()=>{
    let parts;
    const orig = window.print;
    window.print=()=>{
      const sheet=document.querySelector('.ps-printout');
      parts=[sheet.querySelectorAll('.ps-line').length,sheet.querySelectorAll('.ps-line.spent').length];
      window.dispatchEvent(new Event('afterprint'));
    };
    document.querySelector('#spell-content-class .ps-print').click();
    window.print=orig;
    return parts;
  });
  if(touch) {assert.ok(printed[0]>await p.evaluate(()=>getDivineFontSlots()));assert.equal(printed[1],1);}
  else assert.deepEqual(printed,[await p.evaluate(()=>getDivineFontSlots()),1]);
  await p.evaluate(()=>{resetUsedSpellSlots();renderSpells();});
  assert.equal(await count('#divine-font-body .ps-line.spent'),0);
  await p.evaluate(()=>{clearDivineFont();switchSpellSubtab('font');});
  await click('.ps-font-choice');
  assert.equal(await p.evaluate(()=>modalType),'font-pick');
  await p.evaluate(()=>closeModal());
  await load('R-sorcerer-known');
  assert.equal(await count(rank+'.ps-pip'),4);
  await click(rank+'.ps-sig');
  assert.ok(await count('#spell-ranks-container [data-rank="2"] .ps-line.ps-fixed')>=2);
  await click(rank+'.ps-cast');
  await shot('sorcerer');
  await load('M-sorcerer-bard');
  if(!touch) await click('.ps-extra-tab');
  if(!touch) assert.equal(await active(),'extra-bard');
  else await p.waitForSelector('.ps-extra .ps-band',{visible:true,timeout:3000});
  await shot('dedication');
  assert.ok(await count('.ps-extra .ps-pick')>0);
  await click('.ps-extra .ps-pick');
  await click('.ps-choice .ps-option');
  await click('.picker-apply');
  if(!touch) assert.equal(await active(),'extra-bard');
  else await p.waitForSelector('.ps-extra .ps-band',{visible:true,timeout:3000});
  assert.ok(await p.evaluate(()=>state.extraCasters.bard.cantrips[0].id));
  await view(960);
  await shot('compact');
  assert.ok(await p.evaluate(()=>{const host=document.querySelector('#right-content');return host.scrollWidth<=host.clientWidth+1;}));
  await view(850);
  await p.waitForSelector('.ps-extra .ps-band',{visible:true,timeout:3000});
  assert.equal(await count('.ps-extra'),1);
  assert.equal(await count('#btn-memorize-spells'),0);
  if(!touch) {
    await view(1280);
    await p.waitForSelector('.ps-extra-tab',{visible:true,timeout:3000});
  } else await view(390);
  // 집중·선천·의식·클래스 주문은 묶음만 다를 뿐 같은 행이어야 한다(높이·글자·열·아이콘).
  await view(1400);
  await load('Q-wizard-prep');
  await p.evaluate(async()=>{
    await _loadRitualKo();
    state.spells.focus=[{id:'force-bolt',name:'역장 화살'},{id:'soothe',name:'진정'}];
    state.spells.innate=[{id:'light',name:'빛',type:'cantrip',uses:'자유',tradition:'비전',_source:'시험'},{id:'fear',name:'공포',type:'spell',uses:'하루 1회',rank:1,tradition:'비전'},{id:'heal',name:'치유',type:'spell',uses:'하루 3회',rank:2,tradition:'신성'}];
    state.rituals=['animate-object','resurrect'];state.innateSpellsUsed={};
    renderSpells();
    document.querySelector('#fp-max').value=2;document.querySelector('#fp-cur').value=2;DesktopSpells.drawFocus();
  });
  const shape={};
  for(const [t,host] of [['class','#spells-cantrip'],['class','#spell-ranks-container'],['focus','#spells-focus'],['innate','#spells-innate'],['ritual','#ritual-list']]) {
    if(!touch) await click('#spell-subtab-'+t);
    if(host!=='#spell-ranks-container') await shot('same-'+t);
    shape[host]=await p.$$eval(host+' .ps-line:not(:has(.empty))',ls=>[...new Set(ls.map(l=>{
      const c=getComputedStyle(l),n=getComputedStyle(l.querySelector('.ps-name')),k=getComputedStyle(l.querySelector('.ps-pick'));
      return JSON.stringify([c.minHeight,c.marginTop,c.marginBottom,c.padding,c.borderLeftWidth,c.borderBottomWidth,c.backgroundColor,n.fontSize,n.fontWeight,n.paddingLeft,k.gridTemplateColumns,l.querySelectorAll('img').length]);
    }))]);
  }
  const kinds=new Set(Object.values(shape).flat().map(x=>touch?x.replace(/"[^"]*px [^"]*px"/g,''):x));
  assert.equal(kinds.size,1,JSON.stringify(shape,null,1));
  if(!touch) await click('#spell-subtab-focus');
  // 집중 점수 불꽃은 주문 슬롯과 같은 자리(제목 → 불꽃 → 열 이름 → 줄)에 있어야 한다.
  assert.deepEqual(await p.$eval('#spells-focus .ps-rank:last-child',s=>[...s.children].slice(0,4).map(n=>n.classList[0])),['ps-heading','ps-pips','ps-columns','ps-line']);
  assert.equal(await count('#spells-focus .ps-pip'),2);
  await click('#spells-focus .ps-cast');
  assert.equal(await p.$eval('#fp-cur',e=>e.value),'1');
  assert.equal(await count('#spells-focus .ps-pip.spent'),1);
  assert.equal(await count('#spells-focus .ps-pip.spent:first-child'),1);
  await click('#spells-focus .ps-pip.spent');
  assert.equal(await p.$eval('#fp-cur',e=>e.value),'2');
  await click('#spells-focus .ps-cast');
  await click('#spells-focus .ps-cast');
  assert.equal(await count('#spells-focus .ps-cast:enabled'),0);
  if(!touch) await click('#spell-subtab-innate');
  const innate='#spells-innate section:last-child ';
  await click(innate+'.ps-cast');
  assert.equal(await count(innate+'.spent'),0);
  await click(innate+'.ps-cast');await click(innate+'.ps-cast');
  assert.equal(await count(innate+'.spent'),1);
  assert.equal(await p.evaluate(()=>state.innateSpellsUsed[2]),3);
  await click(innate+'.ps-cast');
  assert.equal(await count(innate+'.spent'),0);
  if(!touch) await click('#spell-subtab-ritual');
  await click('#ritual-list .ps-pick');
  await shot('same-ritual-open');
  assert.equal(await count('#ritual-list .ps-ritual-info'),1);
  assert.ok(!/\d (day|hour|minute)/.test(await p.$eval('#ritual-list .spell-inline-detail',e=>e.innerText)));
  assert.equal(await count('#spells-innate .spell-header-bar .ps-print'),2);
  await click('#ritual-list .ps-remove');
  assert.equal(await p.evaluate(()=>state.rituals.length),1);
  await load('A-fighter');
  assert.equal(await active(),'spell-subtab-ritual');
  assert.equal(await count('#spell-ranks-container .ps-line'),0);
  await shot('ritual');
  // 인쇄 버튼은 코드만 남기고 어느 탭에서도 보이지 않아야 한다.
  for(const t of ['weapons','defense','equip','spells','feats','actions']) {
    await p.evaluate(x=>{try{switchTab(x)}catch(e){}},t);
    assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>/인쇄/.test(b.textContent+(b.getAttribute('aria-label')||''))&&b.getClientRects().length).length),0,t);
  }
  assert.deepEqual(log.filter(x=>x.startsWith('PAGEERR')),[]);
  console.log(touch?'PASS 모바일 주문':'PASS PC 주문');
} catch(e) {
  console.log(log.slice(-5),await p.evaluate(()=>[modalType,document.querySelector('#modal-title').textContent,document.querySelector('#modal-options').innerText.slice(0,100)]));
  await shot('error');
  throw e;
} finally { await browser.close(); }
