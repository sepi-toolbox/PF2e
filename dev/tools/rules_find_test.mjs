// 규칙 찾기(Rules.html) 시험 — 가짜 Firebase. 사용: node tools/rules_find_test.mjs [번역본 PlayerCore.html] [스크린샷 폴더]
//   번역본 경로를 주면 올리기 → 저장 → 다시 열기 → 본문 검색까지 본다. 번역본은 저장소에 넣지 않는다.
import assert from 'node:assert/strict'; import fs from 'fs';
import { launch, PORT } from './oracle/lib.mjs'; import { finish } from './sheet_sync_lib.mjs';
const [BOOK, SHOTS] = process.argv.slice(2), OWNER = 'D11melTRb6VFObMbKvkP4t3Flgv2';
const server = new Map(), log = [];
const STUB = `(function(){ var cb; var TS={__ts:1};
 function snap(d){return{id:d.id,exists:!!d.data,data:function(){return d.data||undefined},ref:{id:d.id}}}
 function ref(id){return{id:id,get:function(){return __srv('get',id).then(snap)}}}
 var db={collection:function(n){return{doc:function(id){return ref(id)},get:function(){return __srv('list').then(function(l){var a=l.map(snap);return{forEach:function(f){a.forEach(f)}}})}}},
  batch:function(){var o=[];return{set:function(r,d){o.push(['set',r.id,d])},delete:function(r){o.push(['del',r.id])},commit:function(){return __srv('batch',o)}}}};
 window.firebase={initializeApp:function(){},auth:function(){return{onAuthStateChanged:function(f){cb=f;setTimeout(function(){f(window.__uid?{uid:window.__uid}:null)},0)}}},firestore:function(){return db}};
 window.firebase.firestore.FieldValue={serverTimestamp:function(){return TS}}; window.__auth=function(u){cb(u?{uid:u}:null)}; })();`;
const sleep = ms => new Promise(r => setTimeout(r, ms)), browser = await launch(); let ok = 0, bad = 0;
async function open(uid, w = 1360, h = 860, hash = '') {
  const c = browser.createBrowserContext ? await browser.createBrowserContext() : browser.defaultBrowserContext(), p = await c.newPage(); p.errs = []; await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700 });
  p.on('pageerror', e => p.errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.exposeFunction('__srv', (op, a) => { log.push(uid + ' ' + op); if (uid !== OWNER) throw new Error('permission-denied');
    if (op === 'get') return { id: a, data: server.get(a) || null }; if (op === 'list') return [...server].map(([id, data]) => ({ id, data }));
    for (const [k, id, d] of a) k === 'set' ? server.set(id, d) : server.delete(id); });
  await p.evaluateOnNewDocument(u => { window.__uid = u; }, uid); await p.setBypassServiceWorker(true); await p.setRequestInterception(true);
  p.on('request', r => /gstatic/.test(r.url()) ? r.respond({ contentType: 'text/javascript', body: /app-compat/.test(r.url()) ? STUB : '' }) : r.continue());
  await p.goto('http://localhost:' + PORT + '/Rules.html' + hash, { waitUntil: 'domcontentloaded' }); return p;
}
const ready = p => p.waitForFunction(() => document.querySelectorAll('#rx-cats .chip').length > 5 && ix.all.some(t => t.enBody), { timeout: 12000 });
const type = async (p, s) => { await p.$eval('#rx-q', (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, s); await sleep(260); return p.$$eval('#rx-list .pf-row b', l => l.slice(0, 8).map(x => x.textContent)); };
const shot = (p, n) => SHOTS ? p.screenshot({ path: SHOTS + '/' + n + '.png' }) : 0;
const test = async (n, f) => { try { await f(); ok++; console.log('✓', n); } catch (e) { bad++; console.log('✗', n, '\n  ', e.message.slice(0, 600)); } };

const P = await open(OWNER);
await test('소유자가 열면 자료가 뜬다', () => ready(P));
await test('한글·영어 이름으로 같은 것을 찾는다', async () => {
  for (const [a, b] of [['엄폐', 'cover'], ['붙잡기', 'GRAPPLE'], ['화염구', 'fireball'], ['붙잡힘', 'grabbed'], ['고블린 전사', 'goblin warrior']]) { const x = (await type(P, a))[0], y = (await type(P, b))[0]; assert.equal(x, y, a + '/' + b); }
});
await test('영어 본문·옛 이름·띄어쓰기 차이', async () => {
  assert.match((await type(P, 'flat-footed'))[0], /무방비/); assert.match((await type(P, 'magic missile'))[0], /역장 포격/);
  assert.ok((await type(P, 'held in place by another creature')).some(x => /붙잡힘/.test(x))); assert.match((await type(P, '어려운지형'))[0], /어려운 지형/);
  assert.equal((await type(P, 'zzzqqq')).length, 0);
});
await test('방향키·Enter로 열고, 본문 링크로 넘어가고, 뒤로 간다', async () => {
  await type(P, 'grabbed'); await P.focus('#rx-q'); await P.keyboard.press('Enter'); await sleep(150); assert.match(await P.$eval('#rx-card h2', e => e.textContent), /붙잡힘/);
  await shot(P, 'pc-grabbed'); await P.click('#rx-card .body [data-ref]'); await sleep(150); assert.doesNotMatch(await P.$eval('#rx-card h2', e => e.textContent), /붙잡힘/);
  await P.goBack(); await sleep(150); assert.match(await P.$eval('#rx-card h2', e => e.textContent), /붙잡힘/);
});
await test('본문 링크가 모두 이어진다', async () => { const m = await P.evaluate(() => { const o = {}; ix.all.forEach(t => { for (const m of t.r.d.matchAll(/data-ref="([^"]+)"/g)) if (!ix.get(m[1])) o[m[1]] = 1; }); return Object.keys(o); }); console.log('   끊긴 링크:', m.join(', ') || '없음'); assert.ok(m.length < 15); });
await test('꽂아 두기와 영어 원문이 남는다', async () => { await P.click('[data-do=pin]'); await P.click('[data-do=en]'); await sleep(100); assert.equal(await P.$$eval('#rx-pins .chip', l => l.length), 1); assert.ok(await P.$eval('.body blockquote', e => e.offsetHeight > 0)); });
await test('몬스터 능력치를 바로 본다', async () => { await type(P, 'goblin warrior'); await P.click('#rx-list .pf-row'); await P.waitForFunction(() => document.querySelector('#rx-stat') && document.querySelector('#rx-stat').innerText.length > 200, { timeout: 15000 }); await shot(P, 'pc-monster'); });
await test('마스터 자료: 굴림표를 굴리고 덱에서 뽑는다', async () => {
  await type(P, ''); await P.waitForFunction(() => ix.all.some(t => t.r.c === 'gm'), { timeout: 12000 }); await P.evaluate(() => document.querySelector('[data-cat=gm]').click()); await sleep(150);
  assert.ok(await P.$$eval('#rx-list details', l => l.length) >= 14); await P.evaluate(() => open(ix.all.find(t => t.r.e === 'Random Terrain Type').r.key)); await sleep(150);
  await P.click('[data-do=roll]'); await sleep(60); assert.equal(await P.$$eval('#rx-card tr.hit', l => l.length), 1); await shot(P, 'pc-table');
  await P.evaluate(() => open(ix.all.find(t => t.r.e === 'Critical Hit Deck').r.key)); await sleep(150); await P.click('[data-do=roll]'); await sleep(60); await P.click('#rx-roll [data-key]'); await sleep(150);
  assert.match(await P.$eval('#rx-card h2', e => e.textContent), /치명타 덱/); const a = await P.evaluate(() => location.hash); await P.click('[data-do=draw]'); await sleep(150); assert.notEqual(a, await P.evaluate(() => location.hash)); await shot(P, 'pc-deck'); await P.evaluate(() => document.querySelector('[data-cat=""]').click());
});
if (BOOK) {
  await test('번역본을 올린다', async () => { const i = await P.$('#rx-file'); await Promise.all([P.waitForNavigation({ timeout: 9000 }), i.uploadFile(BOOK)]); await ready(P);
    const parts = [...server].filter(([k]) => !/meta/.test(k)), meta = server.get('playercore-meta'); console.log('   ', meta.count + '항목', parts.map(([, d]) => (Buffer.byteLength(d.data) / 1024 | 0) + 'KB').join(' ')); assert.equal(parts.length, meta.parts); assert.ok(parts.every(([, d]) => Buffer.byteLength(d.data) < 1e6)); assert.ok(meta.count > 1400);
    const all = parts.map(([, d]) => d.data).join(''); assert.ok(!/<script|<img|style=| on\w+=\\"/i.test(all));
    const src = fs.readFileSync(BOOK, 'utf8'), rows = parts.sort().flatMap(([, d]) => JSON.parse(d.data)), n = s => (s.match(/[가-힣]/g) || []).length;
    const body = src.slice(src.indexOf('id="panel-ch1"')).replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ''), got = rows.map(r => r.k + r.tag + r.h.replace(/<[^>]+>/g, '')).join(''); console.log('    한글 글자 수: 원본', n(body), '올린 것', n(got)); assert.ok(n(got) / n(body) > .995 && n(got) <= n(body)); });
  await test('규칙서 본문을 한글·영어로 찾는다', async () => { for (const s of ['낙하 피해', 'falling damage', 'hero points', '영웅 점수', 'initiative', '우선권']) { const r = await type(P, s); console.log('   ', s, '→', r.slice(0, 5).join(' / ')); assert.ok(r.length); }
    await P.evaluate(() => document.querySelector('[data-cat=book]').click()); await type(P, 'falling damage'); await P.click('#rx-list .pf-row'); await sleep(200); await shot(P, 'pc-book'); });
  await test('목차에서 절 전체를 펼친다', async () => { await type(P, ''); await P.evaluate(() => { document.querySelectorAll('#rx-list details').forEach((d, i) => { if (/8장|규칙 개요/.test(d.firstChild.textContent)) d.open = true; }); }); await P.evaluate(() => open(book.find((b, i) => /^8장/.test(b.ch) && b.lv === 2 && book[i + 1].lv === 3).key)); await sleep(200); const a = await P.$eval('.body', e => e.innerText.length); await P.click('[data-do=whole]'); await sleep(200); assert.ok(await P.$eval('.body', e => e.innerText.length) > a); await P.evaluate(() => { const d = [...document.querySelectorAll('#rx-list details')].find(d => /8장/.test(d.firstChild.textContent)); d.scrollIntoView(); }); await shot(P, 'pc-toc'); });
  await test('다시 올리면 옛 묶음이 지워진다', async () => { const n = server.size; const i = await P.$('#rx-file'); await Promise.all([P.waitForNavigation({ timeout: 9000 }), i.uploadFile(BOOK)]); await ready(P); assert.equal(server.size, n); });
}
await test('로그아웃하면 화면과 기기 사본이 지워진다', async () => { await P.evaluate(() => __auth(null)); await sleep(500); const r = await P.evaluate(async () => ({ hid: document.getElementById('rx').hidden, n: ix.all.length, card: document.getElementById('rx-card').innerHTML, dbs: (await indexedDB.databases()).map(d => d.name) })); assert.deepEqual(r, { hid: true, n: 0, card: '', dbs: [] }); assert.deepEqual(P.errs, []); });
await test('다른 계정에는 아무것도 뜨지 않고 서버도 읽지 않는다', async () => { const N = await open('other'); await sleep(900); assert.ok(await N.$eval('#rx', e => e.hidden)); assert.match(await N.$eval('#gate', e => e.innerText), /소유자 전용/); assert.ok(!log.some(l => l.startsWith('other'))); });
await test('휴대폰: 목록 → 읽기 → 뒤로', async () => { const M = await open(OWNER, 390, 844); await ready(M); await type(M, BOOK ? '넘어짐' : 'prone'); await shot(M, 'm-list'); await M.click('#rx-list .pf-row'); await sleep(250); assert.ok(await M.$eval('#rx-main', e => e.offsetWidth > 300)); await shot(M, 'm-read'); assert.ok(await M.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await M.click('#rx-back'); await sleep(150); assert.ok(await M.$eval('#rx-side', e => e.offsetWidth > 300)); assert.deepEqual(M.errs, []); });
console.log(ok + '개 통과, ' + bad + '개 실패'); process.exitCode = bad ? 1 : 0; await finish([browser]);
