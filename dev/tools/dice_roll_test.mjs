// 주사위 굴림 검사 — 겹쳐 굴려도 결과가 빠지지 않고, 굴림마다 제 시간에 사라지는지 본다
import {launch, PORT} from './oracle/lib.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const open = async (setup) => {
  const p = await (await browser.createBrowserContext()).newPage();
  p.errors = []; p.warns = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => { if (/PFDice|DiceRoller/.test(m.text())) p.warns.push(m.text()); });
  await p.setViewport({width: 1000, height: 700});
  if (setup) await setup(p);
  await p.goto('http://localhost:' + PORT + '/index.html', {waitUntil: 'domcontentloaded'});
  await p.waitForFunction(() => window.PFDice && window.DiceRoller !== undefined || (window.PFDice && typeof DiceRoller !== 'undefined'));
  await p.evaluate(() => { selectMode('player'); window.L = []; DiceRoller.onRoll(e => L.push({label: e.label, at: performance.now(), dice: e.dice, total: e.total})); });
  return p;
};
const labels = p => p.evaluate(() => L.map(e => e.label));
const until = (p, n) => p.waitForFunction(n => L.length >= n, {timeout: 20000}, n);
const shown = p => p.evaluate(() => PFDice.onScreen());

const cases = {
  async '열자마자 굴려도 3D'() {
    const p = await open();
    await p.evaluate(() => DiceRoller.rollQuick(20, 1, 3, 'A'));
    await until(p, 1);
    assert.equal(await shown(p), 1); assert.deepEqual(p.warns, []); return p;
  },
  async '겹친 굴림은 쌓이고 저마다 사라진다'() {
    const p = await open();
    await p.evaluate(() => DiceRoller.rollQuick(6, 3, 0, 'A'));
    await until(p, 1); await sleep(3300);
    await p.evaluate(() => DiceRoller.rollQuick(20, 2, 0, 'B'));
    assert.equal(await shown(p), 5);
    await sleep(1700);                                 // A의 시간은 끝나고 B는 구르는 중
    assert.equal(await shown(p), 2);
    await until(p, 2); assert.deepEqual(await labels(p), ['A', 'B']);
    await sleep(3500); assert.equal(await shown(p), 2);
    if (process.env.SHOTS) await p.screenshot({path: process.env.SHOTS + '/later.png'});
    await sleep(1500); assert.equal(await shown(p), 0);
    // 다 치운 뒤에도 다시 굴러야 한다
    await p.evaluate(() => DiceRoller.rollQuick(100, 1, 0, 'C'));
    await until(p, 3); assert.equal(await shown(p), 1); assert.deepEqual(p.warns, []); return p;
  },
  async '연달아 굴려도 결과가 하나도 빠지지 않는다'() {
    const p = await open();
    await p.evaluate(async () => {
      const sides = [4, 6, 8, 10, 12, 20, 100];
      for (let i = 0; i < 14; i++) { DiceRoller.rollQuick(sides[i % 7], 1 + i % 3, 0, 'R' + i); await new Promise(r => setTimeout(r, 180)); }
    });
    await sleep(600); if (process.env.SHOTS) await p.screenshot({path: process.env.SHOTS + '/many.png'});
    await until(p, 14);
    assert.equal(new Set(await labels(p)).size, 14);
    assert.ok(await p.evaluate(() => L.every(e => e.dice.every(d => d.value >= 1 && d.value <= d.sides) && e.total === e.dice.reduce((n, d) => n + d.value, 0))));
    assert.deepEqual(p.warns, []); await sleep(5200); assert.equal(await shown(p), 0); return p;
  },
  async '너무 많으면 오래된 것부터 치운다'() {
    const p = await open();
    await p.evaluate(() => DiceRoller.rollQuick(6, 18, 0, 'A')); await until(p, 1);
    await p.evaluate(async () => { DiceRoller.rollQuick(6, 18, 0, 'B'); DiceRoller.rollQuick(6, 18, 0, 'C'); await new Promise(r => setTimeout(r, 50)); });
    assert.equal(await shown(p), 36);                    // 멈춘 A만 치우고 구르는 B는 그대로
    await until(p, 3);
    await p.evaluate(() => DiceRoller.rollQuick(6, 60, 0, '예순 개'));   // 한 번에 한도를 넘으면 평면 주사위
    await until(p, 4); assert.equal(await p.evaluate(() => L[3].dice.length), 60);
    assert.equal(p.warns.length, 1); return p;
  },
  async '그래픽이 끊기면 다시 띄운다'() {
    const p = await open();
    await p.evaluate(() => DiceRoller.rollQuick(20, 1, 0, 'A')); await until(p, 1);
    await p.evaluate(() => document.querySelector('#pf-dice-box canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await sleep(300);
    await p.evaluate(() => DiceRoller.rollQuick(20, 1, 0, 'B')); await until(p, 2);
    assert.equal(await shown(p), 1);
    assert.equal(await p.$$eval('#pf-dice-box canvas', c => c.length), 1); return p;
  },
  async '끄거나 쓸 수 없으면 평면 주사위, 고정 수치는 바로'() {
    const p = await open(async p => p.evaluateOnNewDocument(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; }));
    await p.evaluate(() => { DiceRoller.rollQuick(20, 1, 0, 'A'); DiceRoller.rollQuick(6, 2, 0, 'B'); DiceRoller.rollFormula('5', '고정'); });
    await until(p, 3);
    assert.deepEqual(await p.$$eval('.dice-anim-roll .dice-anim-total-label', r => r.map(e => e.textContent)), ['A', 'B']);
    await p.waitForFunction(() => !document.querySelector('.dice-anim-roll'));
    await p.evaluate(() => { localStorage.setItem('pf2e_dice3d', 'off'); DiceRoller.rollQuick(20, 1, 0, 'D'); DiceRoller.rollQuick(20, 1, 0, 'E'); });
    assert.deepEqual(await p.$$eval('.dice-anim-roll .dice-anim-total-label', r => r.map(e => e.textContent)), ['D', 'E']);
    await sleep(700); if (process.env.SHOTS) await p.screenshot({path: process.env.SHOTS + '/flat.png'});
    await until(p, 5); await p.waitForFunction(() => !document.querySelector('.dice-anim-roll')); return p;
  },
};
let failed = 0;
await Promise.all(Object.entries(cases).map(async ([name, run]) => {
  try { const p = await run(); assert.deepEqual(p.errors, []); console.log('통과', name); }
  catch (e) { failed++; console.log('실패', name, '\n', e.message.slice(0, 600)); }
}));
await Promise.race([browser.close(), sleep(5000)]);   // 그래픽을 끊은 뒤에는 브라우저가 안 닫힐 때가 있다
browser.process()?.kill('SIGKILL');
process.exit(failed ? 1 : 0);
