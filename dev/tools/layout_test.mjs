// 실행 전 개발판을 로컬에서 연다. tools/oracle/lib.mjs의 PF_PORT 사용.
import { launch, openPage, HERE } from './oracle/lib.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const browser = await launch();
try {
  const { p, log } = await openPage(browser);
  const actor = JSON.parse(fs.readFileSync(HERE + '/actors/P-fighter-gear.json', 'utf-8'));
  await p.evaluate(a => PFImport.apply(a), actor);
  const visible = s => p.waitForSelector(s, {visible:true, timeout:3500});
  const click = async s => { await visible(s); await p.click(s); };
  const tab = t => click('#right-tabs [data-tab="' + t + '"]');
  const input = await p.$('#f-name');
  const snapshot = () => p.evaluate(() => JSON.stringify([state.feats,state.growth,state.coreChoices,document.getElementById('f-name').value]));
  const original = await snapshot();
  const shots = process.env.SHOTS;
  async function capture(name) {
    if (!shots) return;
    fs.mkdirSync(shots, {recursive:true});
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({path: shots + '/' + name + '.png'});
  }
  await click('#plan-toggle');
  await capture('plan-hidden');
  assert.equal(await p.$eval('#sidebar', n => n.offsetWidth),0);
  await click('#plan-toggle');
  await visible('#sidebar');
  await tab('feats');
  await click('#panel-feats .feat-entry .feat-card-header');
  await visible('#panel-feats .expanded .feat-detail');
  assert.equal(await snapshot(),original);
  assert.equal(await p.$$eval('#panel-feats input,#panel-feats select,#panel-feats .feat-choice-ctrl', els=>els.length),0);
  console.log('빌드 접기와 재주 열람 통과');
  for (const target of ['#skills-list .skill-name','#lore-list .skill-name','#val-perc','#val-fort','#val-ac']) {
    await click(target);
    if (target === '#lore-list .skill-name') {
      assert.equal(await p.$eval('#lore-list .prof-rank-badge', n=>n.textContent),
        await p.$eval('#profinfo-overlay .pi-teml-b.on', n=>n.textContent));
    }
    await click('#profinfo-overlay .pi-finish');
  }
  await click('.hp-gauge-bar');
  await click('#modal-overlay .modal-close');
  await click('#dice-fab');
  await click('#dice-tray.open .dice-tray-close');
  await click('.sheet-tools button:nth-child(2)');
  await p.type('#modal-search', 'frightened');
  await click('#modal-options .opt-row');
  await click('#pc-apply');
  await click('#active-conditions-list > div > span:last-child');
  await p.waitForSelector('#active-conditions-list > div', {hidden:true, timeout:3000});
  await tab('weapons');
  await click('#panel-weapons .wtop-btn');
  await p.type('#modal-search','롱소드');
  await visible('#modal-options .opt-row');
  assert.ok((await p.$eval('#modal-options',n=>n.textContent)).includes('롱소드'));
  await p.evaluate(() => [...document.querySelectorAll('#modal-overlay button')].find(b => b.offsetWidth && /취소|닫기/.test(b.textContent)).click());
  console.log('기술·지식·지각·내성·방어도·HP·주사위·상태이상·무기 검색 통과');
  const after = await snapshot();
  for (const width of [1440,1024,901,900,390,360,1280]) {
    await p.setViewport({width,height:800});
    await p.waitForFunction(w => !!document.querySelector('#summary-stats #f-name') === (w>900),{},width);
    const tabs = await p.$$eval('#right-tabs .tab',els=>els.filter(e=>e.offsetWidth).map(e=>e.dataset.tab));
    assert.equal(tabs.length,width>900 ? 8 : 10);
    for (const t of tabs) {
      await tab(t);
      await visible(t==='growth' ? '#sidebar' : '#panel-'+t);
      if (width === 1440 || width === 390) await capture(width + '-' + t);
      const bad = await p.evaluate(() => {
        const desktop = innerWidth > 900;
        const targets = desktop ? ['#right-tabs','#right-content','#sidebar','#sheet-checks','#sheet-summary'] : ['html'];
        return targets.filter(s=>{const el=document.querySelector(s);return el.scrollWidth>el.clientWidth+1;});
      });
      assert.deepEqual(bad,[],width+' '+t+' 가로 넘침 '+bad);
    }
    if (width === 390) {
      await tab('skills');
      await tab('growth');
    }
    assert.ok(await input.evaluate(n=>n===document.getElementById('f-name')));
    assert.equal(await snapshot(),after);
    console.log(width+'px '+tabs.length+'개 탭 통과');
  }
  await p.evaluate(() => { DiceRoller.onRoll(result => {window.testRoll = result;}); });
  await click('#skills-list .quick-check');
  await p.waitForFunction(() => window.testRoll, {timeout:12000});
  assert.ok(await p.evaluate(() => window.testRoll.modifier===parseInt(document.querySelector('#skills-list .skill-total').textContent,10)));
  console.log('기술 바로 굴리기 수정치 확인');
  assert.deepEqual(log.filter(x=>x.startsWith('PAGEERR')),[]);
} finally {
  await browser.close();
}
