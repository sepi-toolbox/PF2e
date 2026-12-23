// 실제 시트(index.html) 둘을 창 없는 크롬으로 열어 GM ↔ 플레이어 연동을 본다.
//   Firebase 자리에 가짜 서버를 끼운다(지연·끊김을 화면마다 조절). 엔진 자체의 시험은 char_sync_test.mjs.
// 사용(dev 폴더에서): sh tools/oracle/serve.zsh 로 서빙한 뒤  node tools/sheet_sync_test.mjs
import assert from 'node:assert/strict';
import fs from 'fs'; import path from 'path';
import { launch, PORT, HERE } from './oracle/lib.mjs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const golden = id => JSON.parse(fs.readFileSync(path.join(HERE, 'golden', id + '.json'), 'utf8')).save;

// ───────────── 가짜 서버 (node 쪽) ─────────────
const docs = new Map();          // path → {fields, ver}
const subs = new Map();          // "페이지:번호" → {path, page, lid(페이지 안의 구독 번호), net}
let clock = 1700000000000, commits = 0, writesLog = [];
const stamp = v => {
  if (v && typeof v === 'object') { if (v.__ts) return { __time: ++clock }; for (const k in v) v[k] = stamp(v[k]); }
  return v;
};
function setPath(obj, dotted, val) {
  const ks = dotted.split('.'); let o = obj;
  for (let i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
  if (val && val.__del) delete o[ks.at(-1)]; else o[ks.at(-1)] = val;
}
function mergeInto(dst, src) {    // Firestore set(merge): 맵은 깊게 합친다
  for (const k in src) {
    const v = src[k];
    if (v && v.__del) delete dst[k];
    else if (v && typeof v === 'object' && !Array.isArray(v) && !v.__time && dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) mergeInto(dst[k], v);
    else dst[k] = v;
  }
}
const snapOf = p => { const d = docs.get(p); return { path: p, id: p.split('/').pop(), exists: !!d, data: d ? clone(d.fields) : null, ver: d ? d.ver : 0 }; };
function write(p, kind, data, merge) {
  const prev = docs.get(p);
  if (kind === 'delete') { if (prev) docs.delete(p); }
  else {
    let fields;
    if (kind === 'update') { if (!prev) throw new Error('No document to update: ' + p); fields = clone(prev.fields); for (const k in data) setPath(fields, k, stamp(clone(data[k]))); }
    else if (merge && prev) { fields = clone(prev.fields); mergeInto(fields, stamp(clone(data))); }
    else { fields = stamp(clone(data)); for (const k in fields) if (fields[k] && fields[k].__del) delete fields[k]; }
    docs.set(p, { fields, ver: (prev ? prev.ver : 0) + 1 });
  }
  commits++; writesLog.push(kind + ' ' + p);
  for (const [id, s] of subs) if (s.path === p) push(id);
}
function push(id) {
  const s = subs.get(id); if (!s) return;
  const net = s.net;
  if (!net.online) { s.queued = true; return; }
  s.chain = s.chain.then(() => sleep(net.latency)).then(() => {
    if (!subs.has(id) || !net.online) { if (subs.has(id)) s.queued = true; return; }
    return s.page.evaluate((lid, snap) => window.__fsPush(lid, snap), s.lid, snapOf(s.path)).catch(() => {});
  });
}
const seed = (p, fields) => docs.set(p, { fields: stamp(clone(fields)), ver: 1 });
const charData = p => { const d = docs.get(p); return d && d.fields.data ? JSON.parse(d.fields.data) : null; };

// ───────────── 가짜 Firebase (브라우저 쪽) ─────────────
const STUB = `(function(){
  var TS={__ts:true}, DEL={__del:true}, lid=0, L={};
  window.__fsPush=function(id,s){ if(L[id]) L[id](s); };
  function rev(v){ if(v&&typeof v==='object'){ if(v.__time){ var t=v.__time; return {toMillis:function(){return t},toDate:function(){return new Date(t)},seconds:Math.floor(t/1000)}; } for(var k in v) v[k]=rev(v[k]); } return v; }
  function wrap(s){ return { exists:s.exists, id:s.id, data:function(){ return s.exists?rev(JSON.parse(JSON.stringify(s.data))):undefined; }, metadata:{fromCache:false,hasPendingWrites:false}, ref:doc(s.path), __ver:s.ver }; }
  function aid(){ return 'a'+Math.random().toString(36).slice(2,12); }
  function doc(path){ return { path:path, id:path.split('/').pop(),
    get:function(){ return __fs('get',path).then(wrap); },
    set:function(d,o){ return __fs('set',path,d,!!(o&&o.merge)); },
    update:function(d){ return __fs('update',path,d); },
    delete:function(){ return __fs('delete',path); },
    onSnapshot:function(a,b,c){ var next=typeof a==='function'?a:b; var id=++lid; L[id]=function(s){ next(wrap(s)); }; __fs('listen',path,id); return function(){ delete L[id]; __fs('unlisten',id); }; },
    collection:function(n){ return col(path+'/'+n); } }; }
  function qsnap(list){ var ds=list.map(wrap); return { empty:!ds.length, size:ds.length, docs:ds, forEach:function(f){ ds.forEach(f); }, docChanges:function(){ return []; } }; }
  function col(path){ var f=[]; var api={ path:path,
    doc:function(id){ return doc(path+'/'+(id||aid())); },
    add:function(d){ var r=doc(path+'/'+aid()); return r.set(d).then(function(){ return r; }); },
    where:function(k,op,v){ f.push([k,v]); return api; }, orderBy:function(){ return api; }, limit:function(){ return api; },
    get:function(){ return __fs('query',path,f).then(qsnap); },
    onSnapshot:function(){ return function(){}; } }; return api; }
  var db={ collection:col,
    batch:function(){ var ops=[]; return { delete:function(r){ ops.push(r.path); }, commit:function(){ return Promise.all(ops.map(function(p){ return __fs('delete',p); })); } }; },
    runTransaction:async function(fn){ for(var n=0;n<8;n++){ var reads={}, writes=[];
      var tx={ get:function(r){ return __fs('get',r.path).then(function(s){ reads[r.path]=s.ver; return wrap(s); }); }, set:function(r,d,o){ writes.push([r.path,d,!!(o&&o.merge)]); } };
      var res=await fn(tx); if(await __fs('commit',reads,writes)) return res; }
      throw new Error('contention'); } };
  var cbs=[], user=window.__user||null;
  var auth={ get currentUser(){ return user; }, onAuthStateChanged:function(cb){ cbs.push(cb); setTimeout(function(){ cb(user); },0); }, signOut:function(){ user=null; cbs.forEach(function(cb){ cb(null); }); return Promise.resolve(); }, signInWithPopup:function(){ return Promise.reject(new Error('no login in test')); } };
  var fb={ initializeApp:function(){}, auth:function(){ return auth; }, firestore:function(){ return db; } };
  fb.auth.GoogleAuthProvider=function(){};
  fb.firestore.FieldValue={ serverTimestamp:function(){ return TS; }, delete:function(){ return DEL; } };
  fb.firestore.Timestamp={ now:function(){ return rev({__time:Date.now()}); } };
  window.firebase=fb;
})();`;

async function openSheet(browser, user, query, viewport) {
  const page = await browser.newPage();
  if (viewport) await page.setViewport(viewport);
  const net = { latency: 0, online: true };
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 300)));
  page.on('dialog', d => d.accept().catch(() => {}));
  // 새로고침하면 그 화면의 옛 구독은 사라진다(번호가 1부터 다시 매겨지므로 남겨 두면 엉뚱한 곳에 꽂힌다)
  page.on('framenavigated', f => { if (f === page.mainFrame()) for (const [id, s] of subs) if (s.page === page) subs.delete(id); });
  await page.setBypassServiceWorker(true);       // 서비스 워커를 거치면 가짜 Firebase 대신 진짜가 실린다
  await page.setRequestInterception(true);
  page.on('request', r => {
    const u = r.url();
    if (u.includes('firebase-app-compat')) return r.respond({ contentType: 'application/javascript', body: STUB });
    if (u.includes('gstatic.com/firebasejs')) return r.respond({ contentType: 'application/javascript', body: '' });
    r.continue();
  });
  await page.exposeFunction('__fs', async (op, a, b, c) => {
    if (op === 'unlisten') { subs.delete(page.__id + ':' + a); return true; }
    if (op === 'listen') {
      const id = page.__id + ':' + b; subs.set(id, { path: a, page, net, chain: Promise.resolve(), lid: b });
      push(id);       // 첫 판
      return true;
    }
    await sleep(net.latency);
    if (!net.online) { const e = new Error('client is offline'); throw e; }
    if (op === 'get') return snapOf(a);
    if (op === 'query') {
      const out = [];
      for (const [p, d] of docs) if (p.startsWith(a + '/') && !p.slice(a.length + 1).includes('/') && b.every(([k, v]) => d.fields[k] === v)) out.push(snapOf(p));
      return out;
    }
    if (op === 'set') { write(a, 'set', b, c); return true; }
    if (op === 'update') { write(a, 'update', b); return true; }
    if (op === 'delete') { write(a, 'delete'); return true; }
    if (op === 'commit') {
      await sleep(net.latency);
      if (!net.online) throw new Error('client is offline');
      for (const p in a) if ((docs.get(p)?.ver || 0) !== a[p]) return false;
      for (const [p, d, m] of b) write(p, 'set', d, m);
      return true;
    }
    throw new Error('unknown op ' + op);
  });
  page.__id = user.uid + Math.random().toString(36).slice(2, 6);
  await page.evaluateOnNewDocument(u => { window.__user = u; }, user);
  await page.goto('http://localhost:' + PORT + '/index.html' + (query || ''), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof catalogsReady === 'function', { timeout: 60000 });
  await page.evaluate(() => { try { if (!new URLSearchParams(location.search).get('gmsession')) selectMode('player'); } catch (e) {} });
  const logs = []; page.on('console', m => { logs.push(m.type() + ': ' + m.text().slice(0, 200)); if (logs.length > 60) logs.shift(); });
  try {
    await page.waitForFunction(() => { try { return catalogsReady() && CharSync.isOpen(); } catch (e) { return false; } }, { timeout: 40000 });
  } catch (e) {
    const diag = await page.evaluate(() => { const o = {}; const t = (k, f) => { try { o[k] = f(); } catch (e) { o[k] = 'ERR ' + e.message; } };
      t('ready', () => catalogsReady()); t('sync', () => CharSync.state()); t('user', () => currentUser && currentUser.uid); t('ui', () => _uiReady);
      t('mode', () => document.body.className); t('boot', () => { const b = document.getElementById('boot-loading'); return b && getComputedStyle(b).display; });
      t('block', () => { const b = document.getElementById('sync-block'); return b && b.textContent.slice(0, 120); }); return o; }).catch(x => String(x));
    console.log('열기 실패 진단', user.uid, JSON.stringify(diag), '\n오류', errors, '\n로그', logs.join('\n'));
    throw e;
  }
  const goOnline = () => { net.online = true; for (const [id, s] of subs) if (s.page === page && s.queued) { s.queued = false; push(id); } };
  const sc = { page, net, errors, goOnline, user, logs }; SCREENS.push(sc);
  return sc;
}
const act = (s, fn, ...args) => s.page.evaluate((src, args) => {       // 사용자가 한 것처럼(손댄 흔적을 남기고) 고친다
  document.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  return (0, eval)('(' + src + ')').apply(null, args);
}, fn.toString(), args);
const setHp = (s, v) => act(s, v => { document.getElementById('hp-cur').value = String(v); updateHP(); save(); }, v);
const setNotes = (s, v) => act(s, v => { const el = document.getElementById('f-notes'); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
const addItem = (s, name) => act(s, name => { state.equip.push({ name: name, qty: 1, bulk: 0 }); renderEquip(); save(); }, name);
const view = s => s.page.evaluate(() => { const d = collectData(); return { hp: d.hp.cur, notes: d.fields.notes, name: d.fields.name, equip: d.equip.map(e => e.name), feats: Object.values(d.feats).reduce((n, a) => n + a.length, 0), cls: d.selectedClass, st: CharSync.state() }; });
async function calm(screens, ms = 20000) {
  const end = Date.now() + ms; let ok = 0, last = -1;
  while (Date.now() < end) {
    await sleep(150);
    const sts = await Promise.all(screens.map(s => s.page.evaluate(() => { const t = CharSync.state(); return t.saving || t.applying || t.pending || t.unsaved; })));
    if (!sts.some(Boolean) && commits === last) { if (++ok >= 5) return; } else ok = 0;
    last = commits;
  }
  throw new Error('조용해지지 않음');
}
let passed = 0;
let failed = 0; const SCREENS = [];
async function test(name, fn) {
  for (const s of SCREENS) s.logs.length = 0;
  try { await fn(); passed++; console.log('  ok  ' + name); }
  catch (e) {                                   // 실패해도 나머지를 계속 본다(크롬을 여러 번 띄우지 않게)
    failed++; console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0].slice(0, 300));
    for (const s of SCREENS) {
      const st = await s.page.evaluate(() => { const t = CharSync.state(); const b = document.getElementById('sync-block');
        return JSON.stringify({ st: t, vis: document.visibilityState, block: b ? b.className + '|' + b.textContent.slice(0, 60) : null, status: document.getElementById('save-status')?.textContent }); }).catch(x => String(x));
      console.log('      [' + s.user.uid + '] ' + st.slice(0, 900) + '\n        ' + s.logs.slice(-12).join('\n        '));
    }
    for (const s of SCREENS) { s.net.latency = 0; s.goOnline(); await s.page.evaluate(() => { try { CharSync.escape(); CharSync.wake(); document.getElementById('modal-overlay').classList.add('hidden'); } catch (e) {} }).catch(() => {}); }
    await sleep(3000);
  }
}

// ───────────── 시험 자료 ─────────────
const P1 = 'users/P1/characters/slot1', P2 = 'users/P2/characters/slot1', SES = 'sessions/S1';
const fighter = golden('fighter-05'), cleric = golden('cleric-05');
fighter.fields.name = '발레로스'; cleric.fields.name = '키라';
seed(P1, { data: JSON.stringify(fighter), name: '이름 없음', sessionId: 'S1', updatedAt: { __ts: true } });   // 옛 판이 남긴 모양(rev 없음, 이름 칸 틀림)
seed(P2, { data: JSON.stringify(cleric), name: '이름 없음', sessionId: 'S1', updatedAt: { __ts: true } });
seed('users/GM/characters/slot1', { data: JSON.stringify(cleric), name: 'GM 자신의 캐릭터', updatedAt: { __ts: true } });
seed(SES, { gmUid: 'GM', joinCode: 'ABCDEF', name: '시험 세션', createdAt: { __ts: true },
  players: { P1: { displayName: '플레이어1', slotId: 'slot1' }, P2: { displayName: '플레이어2', slotId: 'slot1' } } });

// 기기 두 대처럼 크롬도 따로 띄운다(한 크롬의 뒷탭은 타이머가 멈춰 실제와 다르게 돈다)
const browser = await launch(), browser2 = await launch();
try {
  const PL = await openSheet(browser2, { uid: 'P1', displayName: '플레이어1', email: 'p1@test' }, '', { width: 390, height: 844, isMobile: true, hasTouch: true });
  const GM = await openSheet(browser, { uid: 'GM', displayName: 'GM', email: 'gm@test' }, '?gmsession=S1');
  await sleep(2500);

  await test('열기만 해서는 서버에 쓰지 않는다', async () => {
    assert.deepEqual(writesLog.filter(w => w.includes('/characters/')), []);
    const g = await view(GM), p = await view(PL);
    assert.equal(g.name, '발레로스'); assert.equal(p.name, '발레로스');
    assert.equal(g.cls, fighter.selectedClass); assert.ok(g.feats > 0);
    assert.equal(g.st.shared, true); assert.equal(p.st.shared, true);
  });
  await test('플레이어 쪽은 다른 기기에서 열어도 세션 화면으로 들어간다', async () => {
    assert.equal(await PL.page.evaluate(() => _sessionMode && !_isGM && document.getElementById('session-bar').style.display), 'flex');
    assert.equal(await GM.page.evaluate(() => document.getElementById('hdr-brand').textContent), '시험 세션 (GM)');
  });
  await test('GM이 고치면 플레이어에게, 플레이어가 고치면 GM에게 — 되받아 쓰지 않는다', async () => {
    const before = commits;
    await setHp(GM, 7);
    await calm([GM, PL]);
    assert.equal((await view(PL)).hp, '7');
    assert.equal(commits - before, 1);
    await setNotes(PL, '플레이어가 쓴 메모');
    await calm([GM, PL]);
    assert.equal((await view(GM)).notes, '플레이어가 쓴 메모');
    assert.equal(commits - before, 2);
    await sleep(1500);
    assert.equal(commits - before, 2, '주고받는 쓰기가 없어야 함');
    const f = docs.get(P1).fields;
    assert.equal(f.name, '발레로스'); assert.equal(f.sessionId, 'S1'); assert.equal(f.rev, 2);
  });
  await test('서버가 느릴 때 양쪽이 동시에 서로 다른 것을 고쳐도 둘 다 남는다', async () => {
    GM.net.latency = 900; PL.net.latency = 600;
    await Promise.all([setHp(GM, 3), addItem(PL, '열쇠 꾸러미')]);
    await sleep(700);
    await Promise.all([addItem(GM, 'GM이 준 반지'), setNotes(PL, '느린 서버에서 쓴 메모')]);
    await calm([GM, PL], 40000);
    GM.net.latency = 0; PL.net.latency = 0;
    const c = charData(P1), g = await view(GM), p = await view(PL);
    assert.equal(c.hp.cur, '3'); assert.equal(c.fields.notes, '느린 서버에서 쓴 메모');
    const names = c.equip.map(e => e.name);
    assert.ok(names.includes('열쇠 꾸러미') && names.includes('GM이 준 반지'), names.join(','));
    assert.equal(names.filter(n => n === '열쇠 꾸러미').length, 1);
    for (const v of [g, p]) { assert.equal(v.hp, '3'); assert.equal(v.notes, '느린 서버에서 쓴 메모'); assert.deepEqual(v.equip, names); }
  });
  await test('연결이 끊기면 화면을 붙잡고, 돌아오면 합친다', async () => {
    PL.net.online = false;
    await setNotes(PL, '끊긴 동안 쓴 메모');
    await setHp(GM, 11);
    await PL.page.waitForSelector('#sync-block:not(.hidden)', { timeout: 9000 });
    assert.match(await PL.page.$eval('#sync-block-title', n => n.textContent), /저장하는 중/);
    assert.equal(await PL.page.$eval('#app-layout', n => n.inert), true);
    PL.goOnline(); await PL.page.evaluate(() => CharSync.wake());
    await calm([GM, PL], 30000);
    assert.equal(await PL.page.$eval('#sync-block', n => n.classList.contains('hidden')), true);
    assert.equal(await PL.page.$eval('#app-layout', n => n.inert), false);
    const c = charData(P1);
    assert.equal(c.hp.cur, '11'); assert.equal(c.fields.notes, '끊긴 동안 쓴 메모');
    assert.equal((await view(PL)).hp, '11'); assert.equal((await view(GM)).notes, '끊긴 동안 쓴 메모');
  });
  await test('고르는 창이 열려 있으면 받은 변경을 미뤘다가 닫으면 올린다', async () => {
    await PL.page.evaluate(() => document.getElementById('modal-overlay').classList.remove('hidden'));
    await setHp(GM, 19);
    await sleep(2500);
    assert.equal((await view(PL)).hp, '11');
    assert.equal(await PL.page.$eval('#save-status', n => n.dataset.sync), 'incoming');
    await PL.page.evaluate(() => document.getElementById('modal-overlay').classList.add('hidden'));
    await calm([GM, PL]);
    assert.equal((await view(PL)).hp, '19');
  });
  await test('GM이 다른 플레이어로 넘어갈 때 저장을 마치고 넘어가며, 섞이지 않는다', async () => {
    await setHp(GM, 23);                                  // 저장 대기(0.5초) 중에 바로 전환
    await GM.page.evaluate(() => gmSwitchTab('P2'));
    await GM.page.waitForFunction(() => CharSync.isOpen() && collectData().fields.name === '키라', { timeout: 20000 });
    assert.equal(charData(P1).hp.cur, '23');
    await sleep(1500);
    assert.equal(charData(P2).fields.name, '키라');
    assert.equal(charData(P2).selectedClass, cleric.selectedClass);
    assert.equal(docs.get(P2).fields.rev, undefined, '열기만 한 문서는 쓰지 않는다');
    await setNotes(GM, 'GM이 키라에게');
    await calm([GM]);
    assert.equal(charData(P2).fields.notes, 'GM이 키라에게');
    assert.equal(charData(P1).fields.name, '발레로스');
    assert.equal(charData(P1).selectedClass, fighter.selectedClass);
    await GM.page.evaluate(() => gmSwitchTab('P1'));
    await GM.page.waitForFunction(() => CharSync.isOpen() && collectData().fields.name === '발레로스', { timeout: 20000 });
    assert.equal((await view(GM)).hp, '23');
  });
  await test('추방되면 플레이어는 개인 모드로 돌아가고 GM은 남은 플레이어로 넘어간다', async () => {
    write(P1, 'update', { sessionId: { __del: true } });
    write(SES, 'update', { 'players.P1': { __del: true } });
    await PL.page.waitForFunction(() => !_sessionMode && CharSync.isOpen(), { timeout: 20000 });
    await GM.page.waitForFunction(() => CharSync.isOpen() && collectData().fields.name === '키라', { timeout: 20000 });
    await sleep(1200);
    assert.equal((await view(PL)).st.shared, false);
    await setNotes(PL, '세션을 나온 뒤');
    await calm([PL]);
    assert.equal(charData(P1).fields.notes, '세션을 나온 뒤');
    assert.equal(docs.get(P1).fields.sessionId, undefined);
  });
  await test('GM이 보던 시트를 초기화하면 그 플레이어의 문서만 비고, 세션 연결과 GM 자신의 캐릭터는 그대로다', async () => {
    await setNotes(GM, '초기화 직전에 쓴 메모');            // 밀린 저장이 지운 문서를 되살리면 안 된다
    await Promise.all([GM.page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }), GM.page.evaluate(() => { executeReset(); })]);
    await GM.page.waitForFunction(() => { try { return catalogsReady() && CharSync.isOpen(); } catch (e) { return false; } }, { timeout: 40000 });
    await sleep(1500);
    const f = docs.get(P2).fields;
    assert.equal(f.data, undefined); assert.equal(f.sessionId, 'S1');
    assert.equal((await view(GM)).name, ''); assert.equal((await view(GM)).st.sessionId, 'S1');
    assert.equal(docs.get('users/GM/characters/slot1').fields.name, 'GM 자신의 캐릭터');
    await setNotes(GM, '비운 뒤 다시 쓰기');
    await calm([GM]);
    assert.equal(charData(P2).fields.notes, '비운 뒤 다시 쓰기'); assert.equal(docs.get(P2).fields.sessionId, 'S1');
  });
  assert.deepEqual(GM.errors, [], 'GM 화면 오류'); assert.deepEqual(PL.errors, [], '플레이어 화면 오류');
  console.log('\n' + passed + '개 통과' + (failed ? ', ' + failed + '개 실패' : '')); if (failed) process.exitCode = 1;
} finally { await browser.close().catch(() => {}); await browser2.close().catch(() => {}); }
