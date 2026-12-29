// 캐릭터 연동 엔진(cs_sync.js) 시험. dev 폴더에서: node tools/char_sync_test.mjs
// 가짜 서버(지연·끊김·수신 누락을 흉내 냄) 위에서 여러 화면이 같은 문서를 고치는 상황을 돌린다.
import assert from 'node:assert/strict';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const Core = require('../cs_sync.js');
const { diff, patch, eq, clone } = Core;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let passed = 0;
const quiet = fn => async (...a) => { const w = console.warn, e = console.error; console.warn = console.error = () => {}; try { return await fn(...a); } finally { console.warn = w; console.error = e; } };
async function test(name, fn) { try { await quiet(fn)(); passed++; console.log('  ok  ' + name); } catch (e) { console.log('FAIL  ' + name); throw e; } }

// ───────────── 가짜 Firestore ─────────────
const TS = { __ts: true };
class Server {
  constructor() { this.docs = new Map(); this.subs = new Map(); this.clock = 1000; this.commits = 0; }
  _notify(path) { for (const s of (this.subs.get(path) || [])) s.push(); }
  _snap(path) {
    const d = this.docs.get(path);
    const copy = d ? clone(d.fields) : null;
    return { exists: !!d, data: () => copy, metadata: { fromCache: false, hasPendingWrites: false }, _ver: d ? d.ver : 0 };
  }
  rawSet(path, fields) {      // 옛 판 클라이언트처럼 문서를 통째로 바꿔 쓴다(rev 없음)
    const prev = this.docs.get(path);
    this.docs.set(path, { fields: Object.assign({}, fields, { updatedAt: ++this.clock }), ver: (prev ? prev.ver : 0) + 1 });
    this.commits++; this._notify(path);
  }
  rawDelete(path) { this.docs.delete(path); this.commits++; this._notify(path); }
  client(o = {}) {
    const srv = this;
    const net = { latency: o.latency || 0, online: true, dropNext: 0 };
    const lag = () => sleep(typeof net.latency === 'function' ? net.latency() : net.latency);
    const offline = () => { const e = new Error('client is offline'); e.code = 'unavailable'; return e; };
    const ref = path => ({
      path,
      async get() { await lag(); if (!net.online) throw offline(); return srv._snap(path); },
      onSnapshot(opts, next) {
        let alive = true, chain = Promise.resolve(), queued = false;
        const sub = { push() {
          if (net.dropNext > 0) { net.dropNext--; return; }      // 수신 누락 흉내
          if (!net.online) { queued = true; return; }
          chain = chain.then(lag).then(() => { if (alive && net.online) next(srv._snap(path)); });
        }, flush() { if (queued) { queued = false; sub.push(); } } };
        if (!srv.subs.has(path)) srv.subs.set(path, new Set());
        srv.subs.get(path).add(sub); net.subs = (net.subs || new Set()).add(sub);
        sub.push();
        return () => { alive = false; srv.subs.get(path).delete(sub); net.subs.delete(sub); };
      }
    });
    const runTransaction = async fn => {
      for (let n = 0; n < 8; n++) {
        const reads = new Map(), writes = [];
        const tx = {
          async get(r) { await lag(); if (!net.online) throw offline(); const s = srv._snap(r.path); reads.set(r.path, s._ver); return s; },
          set(r, data, opt) { writes.push({ r, data, merge: !!(opt && opt.merge) }); }
        };
        const res = await fn(tx);
        await lag(); if (!net.online) throw offline();
        let stale = false;
        for (const [p, v] of reads) if ((srv.docs.get(p)?.ver || 0) !== v) stale = true;
        if (stale) continue;
        for (const w of writes) {
          const prev = srv.docs.get(w.r.path);
          const fields = w.merge && prev ? Object.assign({}, prev.fields) : {};
          for (const k in w.data) fields[k] = w.data[k] === TS ? ++srv.clock : clone(w.data[k]);
          srv.docs.set(w.r.path, { fields, ver: (prev ? prev.ver : 0) + 1 });
          srv.commits++; srv._notify(w.r.path);
        }
        return res;
      }
      throw new Error('contention');
    };
    return { ref, runTransaction, net, goOnline() { net.online = true; for (const s of (net.subs || [])) s.flush(); } };
  }
  data(path) { const d = this.docs.get(path); return d && d.fields.data ? JSON.parse(d.fields.data) : null; }
  fields(path) { return this.docs.get(path)?.fields; }
}

// ───────────── 가짜 화면 ─────────────
const blank = () => ({ fields: { name: '', notes: '' }, hp: { cur: '0', max: '0' }, equip: [], weapons: [], feats: { class: [] }, conditions: {} });
function richness(json) { let d = typeof json === 'string' ? JSON.parse(json) : json; if (!d) return 0; return (d.fields?.name ? 2 : 0) + (d.equip?.length || 0) + (d.weapons?.length || 0) + (d.feats?.class?.length || 0); }
const FAST = { stallMs: 150, stallEscapeMs: 300, txTimeoutMs: 600, openTimeoutMs: 600, verifyTimeoutMs: 400, retryDelays: [40, 80, 120], tickMs: 30, verifyEvery: 4, applyRetryMs: 20, relistenMs: 50 };
function screen(srv, name, o = {}) {
  const fs = srv.client({ latency: o.latency || 0 });
  const ui = { doc: blank(), act: 0, modal: false, blocks: [], notices: [], statuses: [], applies: 0 };
  const derive = () => { if (o.derived) ui.doc.derived = name; };      // 화면마다 다르게 계산되는 값
  const host = {
    collect: () => ui.doc,
    apply: async (obj, opt) => { ui.applies++; ui.doc = obj ? clone(obj) : blank(); derive(); if (opt.onLoaded) opt.onLoaded(); await sleep(o.settle ?? 3); },
    canApply: () => !ui.modal,
    activity: () => ui.act,
    debounce: () => o.debounce ?? 10,
    onStatus: (c) => ui.statuses.push(c),
    onNotice: (c, i) => ui.notices.push([c, i]),
    onBlock: info => ui.blocks.push(info),
    runTransaction: fs.runTransaction,
    serverTimestamp: () => TS,
    richness, ops: o.ops,
    name: obj => obj?.fields?.name || '이름 없음'
  };
  const sync = Core.create(host, Object.assign({}, FAST, o.cfg || {}));
  const edit = fn => { ui.act++; fn(ui.doc); sync.touch(); };       // 사용자가 고친다
  return { name, ui, sync, fs, edit, open: (path, extra) => sync.open({ ref: fs.ref(path), shared: o.shared ?? true, extra }) };
}
const view = d => { const c = clone(d); delete c.derived; return c; };
async function settle(srv, screens, ms = 1500) {       // 모두 조용해질 때까지 기다린다
  const end = Date.now() + ms; let calm = 0, last = -1;
  while (Date.now() < end) {
    await sleep(25);
    const busy = screens.some(s => { const st = s.sync.state(); return st.saving || st.applying || st.pending || st.dirty; });
    if (!busy && srv.commits === last) { if (++calm >= 6) return; } else calm = 0;
    last = srv.commits;
  }
  throw new Error('조용해지지 않음: ' + screens.map(s => JSON.stringify(s.sync.state())).join(' | '));
}
function same(srv, path, screens) {
  const cloud = view(srv.data(path));
  for (const s of screens) assert.deepEqual(view(s.ui.doc), cloud, s.name + ' 화면이 서버본과 다름');
}
const P = 'users/u1/characters/slot1';
function seed(srv, doc, extra = {}) { srv.rawSet(P, Object.assign({ data: JSON.stringify(doc), name: doc.fields.name, rev: 1 }, extra)); srv.commits = 0; }
const hero = () => Object.assign(blank(), { fields: { name: '메리엘', notes: '첫 메모' }, hp: { cur: '30', max: '38' },
  equip: [{ name: '치유 물약', qty: 3 }, { name: '밧줄', qty: 1 }, { name: '횃불', qty: 5 }],
  weapons: [{ id: 'w1', name: '장검', bonus: 0 }, { id: 'w2', name: '단검', bonus: 0 }],
  feats: { class: ['power-attack', 'sudden-charge'] }, conditions: {} });

// ───────────── 1. 바뀐 항목 찾기·얹기 ─────────────
console.log('바뀐 항목 찾기·얹기');
await test('같은 기준 위에 얹으면 정확히 내 것이 된다(무작위 3000회)', () => {
  let seedN = 7; const rnd = n => { seedN = (seedN * 1103515245 + 12345) & 0x7fffffff; return seedN % n; };
  const prim = () => [0, 1, 2, 'a', 'b', '', null, true, false][rnd(9)];
  const gen = depth => {
    const kind = depth > 2 ? 0 : rnd(6);
    if (kind === 0 || kind === 1) return prim();
    if (kind === 2) { const o = {}; for (let i = rnd(4); i > 0; i--) o['k' + rnd(5)] = gen(depth + 1); return o; }
    if (kind === 3) return Array.from({ length: rnd(5) }, () => prim());
    if (kind === 4) { const ids = [1, 2, 3, 4, 5, 6].sort(() => rnd(3) - 1).slice(0, rnd(5)); return ids.map(id => ({ id, v: gen(depth + 1) })); }
    return Array.from({ length: rnd(4) }, () => ({ name: 'n' + rnd(3), q: rnd(3) }));
  };
  const mutate = v => {
    if (rnd(4) === 0) return gen(1);
    if (Array.isArray(v)) { const c = v.map(x => rnd(3) ? x : mutate(x)); if (rnd(2)) c.splice(rnd(c.length + 1), 0, gen(2)); if (c.length && rnd(3) === 0) c.splice(rnd(c.length), 1); if (rnd(4) === 0) c.reverse(); return c; }
    if (v && typeof v === 'object') { const c = {}; for (const k in v) if (rnd(5)) c[k] = rnd(2) ? v[k] : mutate(v[k]); if (rnd(2)) c['k' + rnd(5)] = gen(2); return c; }
    return prim();
  };
  for (let i = 0; i < 3000; i++) {
    const a = { root: gen(0) }, b = clone({ root: mutate(a.root) });
    const d = diff(a, b);
    if (eq(a, b)) { assert.equal(d, undefined); continue; }
    const st = { conflicts: 0 };
    assert.deepEqual(patch(clone(a), d, b, st), b, JSON.stringify([a, b]));
    assert.equal(st.conflicts, 0);
  }
});
await test('서로 다른 항목을 고치면 둘 다 남는다', () => {
  const base = hero(), mine = hero(), theirs = hero();
  mine.hp.cur = '12'; mine.fields.notes = '내 메모';
  theirs.hp.max = '40'; theirs.conditions.frightened = 2; theirs.fields.name = '메리엘 2세';
  const out = patch(clone(theirs), diff(base, mine), mine, { conflicts: 0 });
  assert.deepEqual(out.hp, { cur: '12', max: '40' });
  assert.equal(out.fields.notes, '내 메모'); assert.equal(out.fields.name, '메리엘 2세'); assert.equal(out.conditions.frightened, 2);
});
await test('무기 배열: 한쪽은 추가, 한쪽은 다른 무기 수정', () => {
  const base = hero(), mine = hero(), theirs = hero();
  mine.weapons[0].bonus = 1;
  theirs.weapons.push({ id: 'w3', name: '활', bonus: 0 }); theirs.weapons[1].name = '은 단검';
  const out = patch(clone(theirs), diff(base, mine), mine, { conflicts: 0 });
  assert.deepEqual(out.weapons, [{ id: 'w1', name: '장검', bonus: 1 }, { id: 'w2', name: '은 단검', bonus: 0 }, { id: 'w3', name: '활', bonus: 0 }]);
});
await test('장비 배열(식별 칸 없음): GM이 물건을 주는 동안 플레이어가 다른 물건 수량을 고침', () => {
  const base = hero(), player = hero(), gm = hero();
  player.equip[0].qty = 2;
  gm.equip.push({ name: '마법 반지', qty: 1 });
  const st = { conflicts: 0 };
  const out = patch(clone(gm), diff(base, player), player, st);
  assert.deepEqual(out.equip, [{ name: '치유 물약', qty: 2 }, { name: '밧줄', qty: 1 }, { name: '횃불', qty: 5 }, { name: '마법 반지', qty: 1 }]);
  assert.equal(st.conflicts, 0);
  const out2 = patch(clone(player), diff(base, gm), gm, st);
  assert.deepEqual(out2.equip, out.equip);
});
await test('같은 원소를 양쪽이 고치면 먼저 올라간 쪽이 남고 충돌로 센다', () => {
  const base = hero(), mine = hero(), theirs = hero();
  mine.equip[0].qty = 2; theirs.equip[0].qty = 4;
  const st = { conflicts: 0 };
  const out = patch(clone(theirs), diff(base, mine), mine, st);
  assert.equal(out.equip.length, 3); assert.equal(out.equip[0].qty, 4); assert.equal(st.conflicts, 1);
});
await test('목록에서 뺀 것과 넣은 것이 함께 반영된다', () => {
  const base = hero(), mine = hero(), theirs = hero();
  mine.feats.class = ['sudden-charge', 'intimidating-strike'];
  theirs.feats.class = ['power-attack', 'sudden-charge', 'shield-block'];
  const out = patch(clone(theirs), diff(base, mine), mine, { conflicts: 0 });
  assert.deepEqual(out.feats.class, ['sudden-charge', 'intimidating-strike', 'shield-block']);
});

// ───────────── 2. 엔진 ─────────────
console.log('연동 엔진');
await test('열기만 해서는 쓰지 않는다(화면마다 계산값이 달라도)', async () => {
  const srv = new Server(); seed(srv, hero());
  const A = screen(srv, 'A', { derived: true }), B = screen(srv, 'B', { derived: true });
  await A.open(P); await B.open(P);
  await sleep(300);
  assert.equal(srv.commits, 0);
  assert.equal(A.sync.state().dirty, false);      // 불러온 직후의 화면이 기준이다
  A.ui.doc.late = 'A가 나중에 계산한 값'; B.ui.doc.late = 'B가 나중에 계산한 값';
  A.sync.touch(); B.sync.touch();                 // 사용자가 손대지 않은 저장 요청은 무시된다
  await sleep(300);
  assert.equal(srv.commits, 0);
});
await test('한쪽이 고치면 다른 쪽에 반영되고, 되받아 쓰지 않는다', async () => {
  const srv = new Server(); seed(srv, hero());
  const A = screen(srv, 'A', { derived: true }), B = screen(srv, 'B', { derived: true });
  await A.open(P); await B.open(P);
  A.edit(d => { d.hp.cur = '11'; });
  await settle(srv, [A, B]);
  assert.equal(B.ui.doc.hp.cur, '11');
  assert.equal(srv.commits, 1);
  await sleep(300);
  assert.equal(srv.commits, 1);                   // 주고받는 쓰기 없음
  assert.equal(srv.fields(P).rev, 2);
  assert.equal(srv.fields(P).name, '메리엘');
});
await test('서버가 느릴 때 양쪽이 서로 다른 항목을 동시에 고쳐도 둘 다 남는다', async () => {
  const srv = new Server(); seed(srv, hero());
  const GM = screen(srv, 'GM', { latency: 120 }), PL = screen(srv, 'PL', { latency: 90 });
  await GM.open(P); await PL.open(P);
  GM.edit(d => { d.hp.cur = '5'; d.conditions.dying = 1; });
  PL.edit(d => { d.fields.notes = '물약 마심'; d.equip[0].qty = 2; });
  await settle(srv, [GM, PL], 4000);
  same(srv, P, [GM, PL]);
  const c = srv.data(P);
  assert.equal(c.hp.cur, '5'); assert.equal(c.conditions.dying, 1); assert.equal(c.fields.notes, '물약 마심'); assert.equal(c.equip[0].qty, 2);
});
await test('저장이 가는 도중에 계속 고쳐도 잃지 않는다', async () => {
  const srv = new Server(); seed(srv, hero());
  const GM = screen(srv, 'GM', { latency: 150 }), PL = screen(srv, 'PL', { latency: 20 });
  await GM.open(P); await PL.open(P);
  GM.edit(d => { d.hp.cur = '20'; });
  await sleep(60);                                 // GM 저장이 서버로 가는 중
  GM.edit(d => { d.fields.notes = 'GM 메모'; });
  PL.edit(d => { d.conditions.sickened = 1; });
  await sleep(40);
  PL.edit(d => { d.equip.push({ name: '열쇠', qty: 1 }); });
  await settle(srv, [GM, PL], 5000);
  same(srv, P, [GM, PL]);
  const c = srv.data(P);
  assert.equal(c.hp.cur, '20'); assert.equal(c.fields.notes, 'GM 메모'); assert.equal(c.conditions.sickened, 1); assert.equal(c.equip.length, 4);
});
await test('같은 항목을 동시에 고치면 한 값으로 모인다', async () => {
  const srv = new Server(); seed(srv, hero());
  const GM = screen(srv, 'GM', { latency: 80 }), PL = screen(srv, 'PL', { latency: 60 });
  await GM.open(P); await PL.open(P);
  GM.edit(d => { d.hp.cur = '1'; }); PL.edit(d => { d.hp.cur = '2'; });
  await settle(srv, [GM, PL], 4000);
  same(srv, P, [GM, PL]);
  assert.ok(['1', '2'].includes(srv.data(P).hp.cur));
});
await test('끊겼다 돌아오면 그동안의 양쪽 변경이 합쳐진다 + 화면 붙잡기', async () => {
  const srv = new Server(); seed(srv, hero());
  const GM = screen(srv, 'GM'), PL = screen(srv, 'PL');
  await GM.open(P); await PL.open(P);
  PL.fs.net.online = false;
  PL.edit(d => { d.fields.notes = '끊긴 동안 쓴 메모'; });
  GM.edit(d => { d.hp.cur = '9'; });
  await sleep(260);
  assert.equal(srv.data(P).fields.notes, '첫 메모');
  const shown = PL.ui.blocks.filter(Boolean);
  assert.ok(shown.length && shown[0].kind === 'saving', '저장이 늦으면 화면을 붙잡는다');
  await sleep(200);
  assert.ok(PL.ui.blocks.filter(Boolean).some(b => b.canEscape), '오래 걸리면 빠져나갈 길을 준다');
  PL.sync.escape();
  PL.edit(d => { d.conditions.fatigued = 1; });
  PL.fs.goOnline(); PL.sync.wake();
  await settle(srv, [GM, PL], 4000);
  same(srv, P, [GM, PL]);
  const c = srv.data(P);
  assert.equal(c.fields.notes, '끊긴 동안 쓴 메모'); assert.equal(c.hp.cur, '9'); assert.equal(c.conditions.fatigued, 1);
  assert.equal(PL.ui.blocks[PL.ui.blocks.length - 1], null, '끝나면 붙잡은 화면을 푼다');
});
await test('혼자 쓰는 문서는 저장이 늦어도 화면을 붙잡지 않는다', async () => {
  const srv = new Server(); seed(srv, hero());
  const A = screen(srv, 'A', { shared: false });
  await A.open(P);
  A.fs.net.online = false;
  A.edit(d => { d.hp.cur = '3'; });
  await sleep(400);
  assert.equal(A.ui.blocks.filter(Boolean).length, 0);
  A.fs.goOnline();
  await settle(srv, [A], 3000);
  assert.equal(srv.data(P).hp.cur, '3');
});
await test('실시간 수신이 변경을 놓쳐도 대조에서 찾아 다시 맞춘다', async () => {
  const srv = new Server(); seed(srv, hero());
  const GM = screen(srv, 'GM'), PL = screen(srv, 'PL');
  await GM.open(P); await PL.open(P);
  await sleep(30);
  PL.fs.net.dropNext = 1;                          // 다음 변경 알림을 잃는다
  GM.edit(d => { d.hp.cur = '17'; });
  await sleep(60);
  assert.equal(PL.ui.doc.hp.cur, '30');            // 아직 모름
  await settle(srv, [GM, PL], 2000); await sleep(250);
  assert.equal(PL.ui.doc.hp.cur, '17');
  assert.ok(PL.sync.state().stats.heals >= 1);
  same(srv, P, [GM, PL]);
});
await test('놓친 채로 고쳐도 상대 변경을 덮어쓰지 않는다', async () => {
  const srv = new Server(); seed(srv, hero());
  const GM = screen(srv, 'GM'), PL = screen(srv, 'PL', { cfg: { verifyEvery: 100000 } });
  await GM.open(P); await PL.open(P);
  await sleep(30);
  PL.fs.net.dropNext = 1;
  GM.edit(d => { d.hp.cur = '17'; });
  await sleep(80);
  PL.edit(d => { d.fields.notes = '모르는 채로 고침'; });
  await settle(srv, [GM, PL], 3000);
  same(srv, P, [GM, PL]);
  assert.equal(srv.data(P).hp.cur, '17'); assert.equal(srv.data(P).fields.notes, '모르는 채로 고침');
});
await test('고르는 창이 열려 있으면 받은 변경을 미뤘다가 닫히면 올린다(그사이 내 저장도 병합)', async () => {
  const srv = new Server(); seed(srv, hero());
  const GM = screen(srv, 'GM'), PL = screen(srv, 'PL');
  await GM.open(P); await PL.open(P);
  PL.ui.modal = true;
  GM.edit(d => { d.hp.cur = '8'; });
  await sleep(150);
  assert.equal(PL.ui.doc.hp.cur, '30'); assert.equal(PL.sync.state().pending, true);
  PL.edit(d => { d.feats.class.push('shield-block'); });
  await sleep(150);
  assert.equal(srv.data(P).hp.cur, '8'); assert.deepEqual(srv.data(P).feats.class, ['power-attack', 'sudden-charge', 'shield-block']);
  PL.ui.modal = false;
  await settle(srv, [GM, PL], 3000);
  same(srv, P, [GM, PL]);
});
await test('화면을 갈아 끼우는 동안(hold)에는 쓰지도 받지도 않고, 풀면 한꺼번에 맞춘다', async () => {
  const srv = new Server(); seed(srv, hero());
  const GM = screen(srv, 'GM'), PL = screen(srv, 'PL');
  await GM.open(P); await PL.open(P);
  const w0 = srv.commits;
  PL.sync.hold(true);
  PL.edit(d => { d.fields.name = '반쯤 옮긴 이름'; });            // 작업 도중의 화면
  GM.edit(d => { d.hp.cur = '6'; });
  await sleep(200);
  assert.equal(srv.data(P).fields.name, '메리엘', '도중의 화면이 올라가지 않는다');
  assert.equal(PL.ui.doc.hp.cur, '30', '받은 판이 도중의 화면을 덮지 않는다');
  assert.equal(await PL.sync.flush(), false);
  PL.ui.doc.fields.name = '다 옮긴 이름';                          // save() 없이 화면만 바뀐 채 끝남
  PL.sync.hold(false);
  await settle(srv, [GM, PL], 3000);
  assert.equal(srv.data(P).fields.name, '다 옮긴 이름'); assert.equal(srv.data(P).hp.cur, '6');
  same(srv, P, [GM, PL]);
  assert.ok(srv.commits - w0 <= 3, '쓰기 ' + (srv.commits - w0) + '번');
});
await test('옛 판 클라이언트가 통째로 덮어써도 받아들이고 이어서 쓴다', async () => {
  const srv = new Server(); seed(srv, hero());
  const A = screen(srv, 'A');
  await A.open(P);
  A.edit(d => { d.hp.cur = '22'; });
  await settle(srv, [A]);
  const old = srv.data(P); old.fields.notes = '옛 판이 씀';
  srv.rawSet(P, { data: JSON.stringify(old), name: '이름 없음', sessionId: 's1' });
  await settle(srv, [A]);
  assert.equal(A.ui.doc.fields.notes, '옛 판이 씀');
  A.edit(d => { d.hp.cur = '23'; });
  await settle(srv, [A]);
  assert.equal(srv.data(P).hp.cur, '23'); assert.equal(srv.data(P).fields.notes, '옛 판이 씀');
  assert.equal(srv.fields(P).sessionId, 's1', '다른 칸(sessionId)은 건드리지 않는다');
  assert.equal(srv.fields(P).name, '메리엘');
});
await test('내용이 크게 줄어드는 저장은 보류하고, 사용자가 시킨 초기화는 통과', async () => {
  const srv = new Server(); seed(srv, hero());
  const A = screen(srv, 'A');
  await A.open(P);
  A.edit(d => { Object.assign(d, blank()); });
  await sleep(200);
  assert.equal(srv.data(P).fields.name, '메리엘');
  assert.equal(A.sync.state().held.why, 'destructive');
  assert.equal(await A.sync.flush({ allowDestructive: true }), true);
  assert.equal(srv.data(P).fields.name, '');
});
await test('전환 전 저장: 저장이 안 되면 닫지 않는다', async () => {
  const srv = new Server(); seed(srv, hero());
  const GM = screen(srv, 'GM');
  await GM.open(P);
  GM.edit(d => { d.hp.cur = '4'; });
  assert.equal(await GM.sync.close({ flush: true, strict: true }), true);     // 대기 중인 저장을 끝내고 닫는다
  assert.equal(srv.data(P).hp.cur, '4');
  await GM.open(P);
  GM.fs.net.online = false;
  GM.edit(d => { d.hp.cur = '6'; });
  assert.equal(await GM.sync.close({ flush: true, strict: true }), false);
  assert.equal(GM.sync.isOpen(), true);
  GM.fs.goOnline();
  await settle(srv, [GM], 3000);
  assert.equal(srv.data(P).hp.cur, '6');
});
await test('다른 곳에서 초기화(삭제)하면 빈 시트가 되고 되살리지 않는다', async () => {
  const srv = new Server(); seed(srv, hero());
  const A = screen(srv, 'A'), B = screen(srv, 'B');
  await A.open(P); await B.open(P);
  await sleep(30);
  srv.rawDelete(P);
  await sleep(150);
  assert.equal(B.ui.doc.fields.name, '');
  await sleep(200);
  assert.equal(srv.docs.has(P), false);
});
await test('빈 슬롯: 처음 고칠 때 문서를 만든다', async () => {
  const srv = new Server();
  const A = screen(srv, 'A', { shared: false });
  const r = await A.open(P, { sessionId: 's9' });
  assert.equal(r.exists, false);
  await sleep(150); assert.equal(srv.docs.has(P), false);
  A.edit(d => { d.fields.name = '새 캐릭터'; });
  await settle(srv, [A]);
  assert.equal(srv.fields(P).name, '새 캐릭터'); assert.equal(srv.fields(P).rev, 1); assert.equal(srv.fields(P).sessionId, 's9');
});
await test('불러오지 못하면 열리지 않고, 쓰지도 않는다', async () => {
  const srv = new Server(); seed(srv, hero());
  const A = screen(srv, 'A');
  A.fs.net.online = false;
  await assert.rejects(A.open(P));
  A.edit(d => { d.fields.name = '덮어쓰기'; });
  await sleep(150);
  assert.equal(srv.commits, 0);
});
await test('save()를 부르지 않고 바뀐 것도 감시가 잡아 저장한다', async () => {
  const srv = new Server(); seed(srv, hero());
  const A = screen(srv, 'A');
  await A.open(P);
  A.ui.act++; A.ui.doc.hp.cur = '14';             // touch 없이 화면만 바뀜
  await settle(srv, [A], 2000);
  assert.equal(srv.data(P).hp.cur, '14');
});
await test('셋이 무작위로 마구 고쳐도 끝나면 모두 같다(지연·끊김·누락 섞음)', async () => {
  for (let round = 0; round < 4; round++) {
    const srv = new Server(); seed(srv, hero());
    let n = 31 + round; const rnd = k => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n % k; };
    const S = [screen(srv, 'GM', { latency: () => rnd(60), derived: true }), screen(srv, 'P1', { latency: () => rnd(120), derived: true }), screen(srv, 'P2', { latency: () => rnd(30) })];
    for (const s of S) await s.open(P);
    const last = {};
    for (let i = 0; i < 60; i++) {
      const s = S[rnd(3)], who = S.indexOf(s), k = rnd(7);
      if (k === 0) s.edit(d => { d.hp.cur = String(rnd(40)); });
      if (k === 1) s.edit(d => { const key = 'note' + who; d.fields[key] = 'v' + i; last[key] = 'v' + i; });
      if (k === 2) s.edit(d => { d.conditions['c' + who] = i; last['c' + who] = i; });
      if (k === 3) s.edit(d => { d.equip.push({ name: 'item' + who + '-' + i, qty: 1 }); last['item' + who + '-' + i] = 1; });
      if (k === 4) s.edit(d => { d.weapons.push({ id: 'w' + who + '-' + i, name: '무기', bonus: 0 }); last['w' + who + '-' + i] = 1; });
      if (k === 5) { s.fs.net.online = false; setTimeout(() => { s.fs.goOnline(); s.sync.wake(); }, 40 + rnd(120)); }
      if (k === 6) s.fs.net.dropNext = 1;
      s.sync.escape();
      await sleep(rnd(25));
    }
    for (const s of S) { s.fs.goOnline(); s.sync.wake(); }
    await settle(srv, S, 15000); await sleep(300); await settle(srv, S, 5000);
    same(srv, P, S);
    const c = srv.data(P);
    for (const key in last) {
      if (key.startsWith('note')) assert.equal(c.fields[key], last[key], key);
      else if (key.startsWith('c')) assert.equal(c.conditions[key], last[key], key);
      else if (key.startsWith('item')) assert.equal(c.equip.filter(e => e.name === key).length, 1, key);
      else assert.equal(c.weapons.filter(w => w.id === key).length, 1, key);
    }
    for (const s of S) await s.sync.close();
  }
});

await test('세는 값은 증감으로 합쳐진다: 셋이 마구 고쳐도 합이 정확(지연·끊김·누락·응답 유실)', async () => {
  const ops = { counter: p => /^(hp\.cur|equip\.\*\.qty)$/.test(p) };
  for (let round = +process.env.FROM || 0, end = round + (+process.env.ROUNDS || 12); round < end; round++) {
    const srv = new Server(), h = hero(); h.hp.cur = '1000'; seed(srv, h);
    let n = 77 + round * 13, hp = 1000, qty = 3; const rnd = k => { n = (n * 1103515245 + 12345) & 0x7fffffff; return (n >> 8) % k; };
    const S = ['GM', 'P1', 'P2'].map((w, i) => screen(srv, w, { latency: () => rnd(50 + 40 * i), ops, cfg: round % 2 ? { txTimeoutMs: 150 } : {} }));
    for (const s of S) await s.open(P);
    for (let i = 0; i < 50; i++) {
      const s = S[rnd(3)], k = rnd(6), by = rnd(9) - 4;
      if (k < 2) { s.edit(d => { d.hp.cur = String(+d.hp.cur + by); }); hp += by; }
      if (k === 2 || k === 3) { s.edit(d => { d.equip.find(e => e.name === '치유 물약').qty += by; }); qty += by; }
      if (k === 4) { s.fs.net.online = false; setTimeout(() => { s.fs.goOnline(); s.sync.wake(); }, 40 + rnd(120)); }
      if (k === 5) s.fs.net.dropNext = 1;
      s.sync.escape(); await sleep(rnd(25));
    }
    for (const s of S) { s.fs.goOnline(); s.sync.wake(); }
    await settle(srv, S, 15000); await sleep(200); await settle(srv, S, 5000); same(srv, P, S);
    assert.equal(+srv.data(P).hp.cur, hp); assert.equal(srv.data(P).equip.find(e => e.name === '치유 물약').qty, qty);
    for (const s of S) await s.sync.close();
  }
});
await test('빈칸 있는 주문 칸: 서로 다른 칸을 채우면 자리가 밀리지 않는다', () => {
  const base = { s: [null, null, null] }, mine = { s: [null, null, 'heal'] }, theirs = { s: ['fear', null, null] }, st = { conflicts: 0 };
  assert.deepEqual(patch(clone(theirs), diff(base, mine), mine, st).s, ['fear', null, 'heal']); assert.equal(st.conflicts, 0);
});

console.log('\n' + passed + '개 통과');
process.exit(0);
