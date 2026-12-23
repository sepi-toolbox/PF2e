// ═══════════════════════════════════════════════
//  CharSyncCore — 캐릭터 문서 연동 엔진
// ═══════════════════════════════════════════════
// 캐릭터 문서 하나(users/{uid}/characters/{slot})를 여러 화면이 같이 고칠 때 쓰는 유일한 저장 경로.
// 개인 슬롯, 세션 플레이어, GM 시트 관리가 모두 이 엔진 하나로 읽고 쓴다.
//
// 원칙
//  1. 기준 없이는 쓰지 않는다. 서버본을 불러 화면에 올린 직후의 모습(base)을 기준으로 삼고,
//     지금 화면이 기준과 다를 때만(=실제로 고쳤을 때만) 쓴다. 열기만 해서는 쓰지 않는다.
//  2. 쓸 때는 트랜잭션으로 서버본을 다시 읽는다. 서버본이 내가 아는 것 그대로면 내 화면 전체를 쓰고,
//     그사이 바뀌었으면 버리지 않고 "내가 바꾼 항목만" 최신 서버본 위에 얹는다(항목 단위 병합).
//  3. 받은 변경은 내 미저장 변경을 지킨 채 화면에 올린다. 고르는 창이 열려 있거나 입력 중이면 미룬다.
//  4. 어긋남은 스스로 찾는다. 주기적으로 서버본을 직접 읽어 대조하고, 다르면 다시 맞춘다.
//  5. 저장이 오래 확인되지 않으면(같이 쓰는 문서일 때) 화면을 붙잡아 어긋남이 커지지 않게 한다.
//
// 이 파일은 화면(DOM)을 모른다. 화면과 Firestore는 host 로 받는다 → tools/char_sync_test.mjs 가 가짜로 돌린다.
(function (root) {
  'use strict';

  // ───────────── 값 비교·복사 ─────────────
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function eq(a, b) {
    if (a === b) return true;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
    var aa = Array.isArray(a), ba = Array.isArray(b);
    if (aa !== ba) return false;
    var i;
    if (aa) {
      if (a.length !== b.length) return false;
      for (i = 0; i < a.length; i++) if (!eq(a[i], b[i])) return false;
      return true;
    }
    var ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (i = 0; i < ka.length; i++) if (!has(b, ka[i]) || !eq(a[ka[i]], b[ka[i]])) return false;
    return true;
  }
  // 키 순서와 무관한 문자열 — 식별 칸이 없는 배열 원소를 서로 맞춰 볼 때 쓴다
  function canon(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
  }

  // ───────────── 바뀐 항목 찾기(diff)와 얹기(patch) ─────────────
  // diff(a, b)  : a(기준) → b(지금) 로 가며 바뀐 자리만 표시한 나무. 같으면 undefined.
  //               값은 담지 않는다 — 얹을 때 b 를 같이 넘겨 거기서 읽는다.
  // patch(c, d, b, st) : 다른 문서 c(최신 서버본) 위에 그 변경만 얹은 결과. c 가 a 와 같으면 정확히 b 가 된다.
  var KEY_FIELDS = ['id', 'uid', '_id', 'key'];
  function tk(v) { return typeof v + ':' + v; }
  function idField(arrs) {
    var n = 0, i, j;
    for (i = 0; i < arrs.length; i++) n += arrs[i].length;
    if (!n) return null;
    for (var f = 0; f < KEY_FIELDS.length; f++) {
      var name = KEY_FIELDS[f], ok = true;
      for (i = 0; i < arrs.length && ok; i++) {
        var seen = Object.create(null);
        for (j = 0; j < arrs[i].length; j++) {
          var el = arrs[i][j];
          if (!isObj(el) || el[name] == null || typeof el[name] === 'object' || seen[tk(el[name])]) { ok = false; break; }
          seen[tk(el[name])] = 1;
        }
      }
      if (ok) return name;
    }
    return null;
  }
  function byKey(arr, f) { var m = Object.create(null); arr.forEach(function (el) { m[tk(el[f])] = el; }); return m; }

  function diff(a, b) {
    if (eq(a, b)) return undefined;
    if (b === undefined) return { t: 'del' };
    if (isObj(a) && isObj(b)) {
      var k = {}, key, d;
      for (key in a) if (has(a, key)) { d = diff(a[key], b[key]); if (d) k[key] = d; }
      for (key in b) if (has(b, key) && !has(a, key)) { d = diff(undefined, b[key]); if (d) k[key] = d; }
      return { t: 'obj', k: k };
    }
    if (Array.isArray(a) && Array.isArray(b)) return diffArr(a, b) || { t: 'set' };
    return { t: 'set' };
  }

  function diffArr(a, b) {
    var f = idField([a, b]);
    if (f) {
      // 원소마다 식별 칸이 있는 배열(무기 등): 원소 안쪽까지 항목 단위로 본다
      var ia = byKey(a, f), ib = byKey(b, f), rm = [], add = [], up = {};
      a.forEach(function (el) {
        var key = tk(el[f]);
        if (!(key in ib)) rm.push(key);
        else { var d = diff(el, ib[key]); if (d) up[key] = d; }
      });
      b.forEach(function (el, i) {
        var key = tk(el[f]);
        if (!(key in ia)) add.push({ k: key, after: i ? tk(b[i - 1][f]) : null, at: i });
      });
      var ca = a.filter(function (el) { return tk(el[f]) in ib; }).map(function (el) { return tk(el[f]); });
      var cb = b.filter(function (el) { return tk(el[f]) in ia; }).map(function (el) { return tk(el[f]); });
      return { t: 'arr', f: f, rm: rm, add: add, up: up, order: eq(ca, cb) ? null : b.map(function (el) { return tk(el[f]); }) };
    }
    // 식별 칸이 없는 배열(장비·주문 목록 등): 원소를 통째로 견주어 넣기·빼기·바꾸기로 나눈다
    var n = a.length, m = b.length;
    if (n * m > 250000) return null;
    var sa = a.map(canon), sb = b.map(canon), i, j;
    var L = [];
    for (i = 0; i <= n; i++) { L.push(new Array(m + 1)); L[i][m] = 0; }
    for (j = 0; j <= m; j++) L[n][j] = 0;
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = sa[i] === sb[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var ops = [], da = [], db = [];
    function gap() {
      var p = Math.min(da.length, db.length), x;
      for (x = 0; x < p; x++) ops.push({ old: sa[da[x]], at: db[x] });          // 바꾸기
      for (x = p; x < da.length; x++) ops.push({ old: sa[da[x]], at: null });   // 빼기
      for (x = p; x < db.length; x++) ops.push({ old: null, at: db[x] });       // 넣기
      da = []; db = [];
    }
    i = 0; j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && sa[i] === sb[j]) { gap(); i++; j++; }
      else if (j < m && (i === n || L[i][j + 1] >= L[i + 1][j])) db.push(j++);
      else da.push(i++);
    }
    gap();
    return { t: 'seq', ops: ops };
  }

  function patch(c, d, b, st) {
    if (!d) return c;
    if (d.t === 'set') return clone(b);
    if (d.t === 'del') return undefined;
    if (d.t === 'obj') {
      if (!isObj(b)) return clone(b);
      if (!isObj(c)) return clone(b);            // 서버 쪽 모양이 달라졌으면 내 것을 통째로
      for (var key in d.k) if (has(d.k, key)) {
        var v = patch(c[key], d.k[key], b[key], st);
        if (v === undefined) delete c[key]; else c[key] = v;
      }
      return c;
    }
    if (!Array.isArray(b)) return clone(b);
    if (!Array.isArray(c)) return clone(b);
    return d.t === 'arr' ? patchArr(c, d, b, st) : patchSeq(c, d, b, st);
  }

  function patchArr(c, d, b, st) {
    var f = d.f;
    if (c.length && idField([c]) !== f) return clone(b);
    var ib = byKey(b, f), out = [], there = Object.create(null), i;
    c.forEach(function (el) {
      var key = tk(el[f]);
      there[key] = 1;
      if (d.rm.indexOf(key) >= 0) return;
      out.push(d.up[key] && ib[key] ? patch(el, d.up[key], ib[key], st) : el);
    });
    for (var u in d.up) if (has(d.up, u) && !there[u]) st.conflicts++;   // 내가 고친 원소를 상대가 지웠다 → 상대 것이 남는다
    function at(key) { for (var x = 0; x < out.length; x++) if (tk(out[x][f]) === key) return x; return -1; }
    d.add.forEach(function (op) {
      var el = clone(ib[op.k]); if (el === undefined) return;
      var e = at(op.k);
      if (e >= 0) { out[e] = el; return; }
      var pos;
      if (op.at <= out.length && (op.at === 0 ? op.after === null : tk(out[op.at - 1][f]) === op.after)) pos = op.at;
      else if (op.after !== null && (i = at(op.after)) >= 0) pos = i + 1;
      else pos = Math.min(op.at, out.length);
      out.splice(pos, 0, el);
    });
    if (d.order) {
      var rank = Object.create(null); d.order.forEach(function (key, x) { rank[key] = x; });
      var slots = [], ranked = [];
      out.forEach(function (el, x) { if (tk(el[f]) in rank) { slots.push(x); ranked.push(el); } });
      ranked.sort(function (p, q) { return rank[tk(p[f])] - rank[tk(q[f])]; });
      slots.forEach(function (x, n) { out[x] = ranked[n]; });
    }
    return out;
  }

  function patchSeq(c, d, b, st) {
    var out = c.slice(), so = out.map(canon), mine = [], x;   // mine: 내가 이번에 손댄 자리(다음 연산이 다시 건드리지 않게)
    for (x = 0; x < out.length; x++) mine.push(false);
    function find(s) { for (var i = 0; i < so.length; i++) if (!mine[i] && so[i] === s) return i; return -1; }
    // 1) 바꾸기·빼기 — 옛 원소를 서버 배열에서 찾아 그 자리에서 처리
    d.ops.forEach(function (op) {
      if (op.old === null) return;
      var i = find(op.old);
      if (op.at === null) { if (i >= 0) { out.splice(i, 1); so.splice(i, 1); mine.splice(i, 1); } return; }
      if (i < 0) { st.conflicts++; return; }     // 같은 원소를 상대가 먼저 고치거나 지웠다 → 상대 것이 남는다
      out[i] = clone(b[op.at]); so[i] = canon(b[op.at]); mine[i] = true;
    });
    // 2) 넣기 — 내 배열에서 바로 앞에 있던 원소 뒤에
    d.ops.forEach(function (op) {
      if (op.old !== null || op.at === null) return;
      var anchor = op.at > 0 ? canon(b[op.at - 1]) : null, pos;
      if (op.at <= out.length && (op.at === 0 ? true : so[op.at - 1] === anchor)) pos = op.at;
      else { var i = anchor === null ? -1 : so.lastIndexOf(anchor); pos = i >= 0 ? i + 1 : Math.min(op.at, out.length); }
      out.splice(pos, 0, clone(b[op.at])); so.splice(pos, 0, canon(b[op.at])); mine.splice(pos, 0, true);
    });
    return out;
  }

  // ───────────── 엔진 ─────────────
  var DEFAULTS = {
    stallMs: 5000,            // 저장이 이만큼 확인되지 않으면(같이 쓰는 문서) 화면을 붙잡는다
    stallEscapeMs: 12000,     // 이만큼 지나면 「연결 없이 계속 쓰기」를 열어 준다
    txTimeoutMs: 15000,
    openTimeoutMs: 15000,
    verifyTimeoutMs: 10000,
    retryDelays: [1000, 2000, 4000, 8000, 15000, 30000],
    tickMs: 4000,             // 미저장 감시·미뤄 둔 적용 재시도 주기
    holdMaxMs: 120000,        // hold() 를 풀지 않고 두면 이만큼 뒤에 스스로 푼다
    verifyEvery: 10,          // 몇 번째 주기마다 서버본을 직접 읽어 대조할지(약 40초)
    applyRetryMs: 400,
    relistenMs: 3000
  };

  function withTimeout(p, ms, what) {
    return new Promise(function (res, rej) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; var e = new Error((what || 'sync') + ' timeout'); e.code = 'timeout'; rej(e); } }, ms);
      Promise.resolve(p).then(function (v) { if (!done) { done = true; clearTimeout(t); res(v); } },
                              function (e) { if (!done) { done = true; clearTimeout(t); rej(e); } });
    });
  }

  function create(host, cfg) {
    var C = {}; for (var dk in DEFAULTS) C[dk] = DEFAULTS[dk];
    for (var ck in (cfg || {})) C[ck] = cfg[ck];
    var CLIENT = 'c' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    var S = null, token = 0, tick = null;
    var SEQ = 0;   // 내 저장 시도 번호. 문서의 acks 칸에 "이 화면의 몇 번째 시도까지 서버에 올라갔는지" 적어 둔다
    var stats = { writes: 0, merges: 0, applies: 0, heals: 0, conflicts: 0, failures: 0 };

    function now() { return Date.now(); }
    function snap() { return JSON.parse(JSON.stringify(host.collect())); }
    function shared() { return !!S && (S.shared || !!S.sessionId); }
    function delay() { return host.debounce ? host.debounce(shared()) : (shared() ? 500 : 2000); }
    function status(code, info) {
      if (S) S.status = code;
      try { if (host.onStatus) host.onStatus(code, info || {}); } catch (e) { console.error('[CharSync status]', e); }
    }
    function notice(code, info) { try { if (host.onNotice) host.onNotice(code, info || {}); } catch (e) { console.error('[CharSync notice]', e); } }
    function block(info) {
      if (!S) return;
      if (!info && !S.blockShown) return;
      S.blockShown = !!info;
      try { if (host.onBlock) host.onBlock(info); } catch (e) { console.error('[CharSync block]', e); }
    }
    function act() { return host.activity ? host.activity() : NaN; }
    function readAcks(cd) { try { return cd && cd.acks ? JSON.parse(cd.acks) : {}; } catch (e) { return {}; } }
    function landedOf(cd) { var a = readAcks(cd)[CLIENT]; return a ? a[0] : 0; }
    // 성패를 모르던 시도가 실제로는 올라가 있었다면, 그 시도 때의 내 화면이 "서버에 이미 반영된 내 변경"의 기준이다
    function limboBase(limbo, confirmed, landed) {
      if (!(landed > confirmed)) return null;
      for (var i = 0; i < limbo.length; i++) if (limbo[i].seq === landed) return limbo[i].local;
      return null;
    }
    function refresh() {
      if (!S || S.phase !== 'ready') return;
      if (S.saving) return status('saving');
      if (S.retryTimer) return status('retry', { attempt: S.retry, error: S.lastError });
      if (S.held) return status('held', S.held);
      if (S.applying) return status('applying');
      if (S.pending) return status('incoming');
      if (S.saveTimer) return status('dirty');
      if (S.fromCache || S.listenerOk === false) return status('offline');
      status('synced');
    }

    function teardown() {
      token++;
      if (!S) return;
      if (S.attempt) S.attempt.dead = true;
      if (S.unsub) { try { S.unsub(); } catch (e) {} }
      [S.saveTimer, S.retryTimer, S.pumpTimer, S.relisten].forEach(function (t) { if (t) clearTimeout(t); });
      if (S.stallTimer) clearInterval(S.stallTimer);
      block(null);
      S = null;
      if (tick) { clearInterval(tick); tick = null; }
    }

    // 화면에 올리기. host.apply 는 불러오기를 마친 즉시 o.onLoaded() 를 부르고, 뒤늦게 채워지는 칸까지 끝나면 풀린다.
    // 그 사이에 사용자가 손을 댔다면 "불러온 직후"를 기준으로 삼아, 그 손댄 것이 기준에 묻히지 않게 한다.
    function load(obj, o) {
      var a0 = act(), pre = null;
      o.onLoaded = function () { pre = snap(); };
      return Promise.resolve(host.apply(obj, o)).then(function () {
        var moved = host.activity ? act() !== a0 : false;
        return { base: moved && pre ? pre : snap(), moved: moved };
      });
    }

    // ── 열기 ──
    function open(o) {
      teardown();
      var my = token;
      S = { ref: o.ref, extra: o.extra || null, shared: !!o.shared, phase: 'opening', cloudJson: null, rev: 0, base: null,
            saving: false, applying: false, pending: null, retry: 0, ticks: 0, dirtyTicks: 0, saveSeq: 0, sessionId: null,
            listenerOk: null, fromCache: false, savePromise: Promise.resolve('clean'), applyPromise: Promise.resolve(),
            confirmed: 0, limbo: [] };   // limbo: 성패를 모르는 채 끝난 시도들(응답을 못 받았지만 서버에는 올라갔을 수 있다)
      status('loading');
      return withTimeout(o.ref.get({ source: 'server' }), C.openTimeoutMs, 'open').then(function (doc) {
        if (my !== token) return { superseded: true };
        var cd = doc.exists ? (doc.data() || {}) : null;
        var json = cd && typeof cd.data === 'string' && cd.data ? cd.data : null;
        var obj = json ? JSON.parse(json) : null;      // 깨진 저장본이면 여기서 멈춘다(빈 화면으로 덮어쓰지 않게)
        return load(obj, { first: true }).then(function (L) {
          if (my !== token) return { superseded: true };
          S.cloudJson = json; S.rev = cd && typeof cd.rev === 'number' ? cd.rev : 0;
          S.sessionId = (cd && cd.sessionId) || null;
          S.base = L.base; S.actAtBase = act(); S.quiet = !L.moved;
          S.phase = 'ready';
          listen();
          tick = setInterval(onTick, C.tickMs);
          refresh();
          return { exists: !!json, sessionId: S.sessionId };
        });
      }).catch(function (e) {
        if (my === token && S) { S.phase = 'error'; status('load-failed', { error: e }); }
        throw e;
      });
    }

    // ── 서버 변경 받기 ──
    function listen() {
      var my = token, ref = S.ref;
      function bad(err) {
        if (my !== token || !S) return;
        S.unsub = null; S.listenerOk = false;
        console.error('[CharSync listen]', err);
        if (err && err.code === 'permission-denied') notice('denied', { error: err });
        refresh();
        S.relisten = setTimeout(function () { if (my === token && S && S.phase === 'ready') { S.relisten = null; listen(); } }, C.relistenMs);
      }
      try {
        S.unsub = ref.onSnapshot({ includeMetadataChanges: true }, function (doc) {
          if (my !== token || !S) return;
          onDoc(doc, false);
        }, bad);
      } catch (e) { bad(e); }
    }

    function onDoc(doc, verified) {
      var md = doc.metadata || {};
      if (md.hasPendingWrites) return;
      if (!verified) {
        var was = S.fromCache, wasOk = S.listenerOk;
        S.listenerOk = true; S.fromCache = !!md.fromCache;
        if (was !== S.fromCache || wasOk !== true) refresh();
      }
      if (!doc.exists) {
        if (S.cloudJson !== null && !md.fromCache) { S.pending = { json: null, rev: 0, legacy: true }; pump(); }
        return;
      }
      var cd = doc.data() || {};
      S.sessionId = cd.sessionId || null;
      var json = typeof cd.data === 'string' && cd.data ? cd.data : null;
      if (!json) return;
      var legacy = typeof cd.rev !== 'number', r = legacy ? 0 : cd.rev;
      if (json === S.cloudJson) { if (!legacy && r > S.rev) S.rev = r; if (S.pending && !S.pending.legacy && S.pending.rev < r) S.pending = null; return; }
      if (!legacy && r < S.rev) return;                         // 이미 지나간 판
      if (S.pending && S.pending.json === json) return;
      if (verified && S.listenerOk) { stats.heals++; notice('healed', {}); }   // 실시간 수신이 놓친 변경을 대조에서 찾았다
      S.pending = { json: json, rev: r, legacy: legacy, landed: landedOf(cd) };
      pump();
    }

    function pump() {
      if (!S || S.phase !== 'ready' || !S.pending || S.saving || S.applying || S.hold) return;
      if (S.pending.json === S.cloudJson) { S.pending = null; refresh(); return; }
      if (!host.canApply || host.canApply()) { applyPending(); return; }
      refresh();
      if (!S.pumpTimer) {
        var my = token;
        S.pumpTimer = setTimeout(function () { if (my !== token || !S) return; S.pumpTimer = null; pump(); }, C.applyRetryMs);
      }
    }

    function applyPending() {
      var my = token, p = S.pending, obj = null;
      if (p.json) { try { obj = JSON.parse(p.json); } catch (e) { console.error('[CharSync] 받은 저장본이 깨져 있어 적용하지 않음', e); S.pending = null; return; } }
      S.pending = null; S.applying = true;
      // 받은 판에 내 지난 시도가 이미 들어 있으면 그 뒤에 고친 것만 다시 올린다(같은 변경을 두 번 얹지 않게)
      var local = snap(), from = limboBase(S.limbo, S.confirmed, p.landed || 0) || S.base;
      var d = p.json ? diff(from, local) : undefined;   // 다른 곳에서 초기화했으면 내 미저장 변경도 버린다
      status('applying');
      S.applyPromise = Promise.resolve().then(function () { return load(obj, { first: false }); }).then(function (L) {
        if (my !== token) return;
        S.base = L.base; S.cloudJson = p.json; S.rev = p.rev; S.actAtBase = act(); S.quiet = !L.moved;
        if (p.landed > S.confirmed) { S.confirmed = p.landed; S.limbo = S.limbo.filter(function (x) { return x.seq > p.landed; }); }
        // 성패를 모르는 시도들을 새 기준 위로 옮겨 둔다: "새 기준 + 그 시도 때 내가 바꾼 것".
        // (옮기지 않으면 방금 받은 상대 변경까지 내 변경으로 잘못 세어 두 번 얹게 된다)
        S.limbo.forEach(function (x) { x.local = patch(clone(S.base), x.d, x.local, { conflicts: 0 }); x.d = diff(S.base, x.local); });
        stats.applies++;
        if (L.moved) S.wantSave = true;
        if (!d) return;
        // 아직 저장하지 못한 내 변경을 방금 받은 판 위에 다시 올린다
        // (올리는 사이 사용자가 또 손댄 것이 있으면 그것을 맨 나중에 얹는다 — 나중에 고친 값이 이긴다)
        var st = { conflicts: 0 }, cur = snap(), fresh = L.moved ? diff(L.base, cur) : undefined;
        var target = patch(clone(L.base), d, local, st);
        if (fresh) target = patch(target, fresh, cur, st);
        return host.apply(target, { first: false, reapply: true });
      }).then(function () {
        if (my !== token) return;
        S.applying = false; S.applyErrors = 0;
        notice('applied', { kept: !!d, deleted: !p.json });
        refresh();
        if (d || S.wantSave) schedule(0);
        pump();
      }, function (e) {
        if (my !== token) return;
        console.error('[CharSync apply]', e);
        S.applying = false;
        S.applyErrors = (S.applyErrors || 0) + 1;
        status('error', { error: e });
        if (S.applyErrors < 3) verify(true);      // 서버본을 다시 읽어 한 번 더. 계속 실패하면 멈추고 알린다
        else notice('apply-failed', { error: e });
      });
    }

    // ── 저장 ──
    function touch() {
      if (!S || S.phase !== 'ready') return;
      // 받은 판을 화면에 올린 뒤 사용자가 아무것도 하지 않았다면 쓰지 않는다
      // (화면마다 다르게 계산되는 값이 서로를 끝없이 깨우는 것을 막는다)
      if (S.hold) { S.wantSave = true; return; }
      if (S.quiet) { if (act() === S.actAtBase) return; S.quiet = false; }
      if (S.saving || S.applying) { S.wantSave = true; return; }
      schedule(delay());
      if (!S.retryTimer) status('dirty');
    }
    function schedule(ms) {
      if (!S) return;
      if (S.saveTimer) clearTimeout(S.saveTimer);
      var my = token;
      S.saveTimer = setTimeout(function () { if (my !== token || !S) return; S.saveTimer = null; save(); }, ms);
    }

    function save() {
      if (!S || S.phase !== 'ready') return Promise.resolve('closed');
      if (S.hold) { S.wantSave = true; return Promise.resolve('held'); }   // 화면을 갈아 끼우는 중 — 풀리면 저장한다
      if (S.saving) { S.wantSave = true; return S.savePromise.then(save); }
      if (S.applying) { S.wantSave = true; return S.applyPromise.then(save); }
      if (S.saveTimer) { clearTimeout(S.saveTimer); S.saveTimer = null; }
      if (S.retryTimer) { clearTimeout(S.retryTimer); S.retryTimer = null; }
      var local = snap(), d = diff(S.base, local);
      S.wantSave = false;
      if (!d) { S.retry = 0; S.saveStart = 0; S.held = null; disarm(); refresh(); return Promise.resolve('clean'); }
      var my = token, ref = S.ref, known = S.cloudJson, extra = S.extra, allowD = !!S.allowDestructive;
      var localJson = JSON.stringify(local), seq = ++SEQ, limbo = S.limbo.slice(), confirmed = S.confirmed;
      S.allowDestructive = false; S.quiet = false; S.held = null;
      S.saving = true; if (!S.saveStart) S.saveStart = now();
      status('saving'); arm();
      // 기다리다 포기한 트랜잭션이 뒤늦게 다시 돌아 옛 변경을 얹는 일을 막는다.
      // (포기한 뒤 다른 쓰기가 끼어들면 Firestore 가 이 함수를 다시 부르는데, 그때 스스로 그만둔다.
      //  끼어든 쓰기 없이 그대로 올라가는 것은 해롭지 않다 — 다음 저장이 그 위에 얹는다.)
      var att = { dead: false }; S.attempt = att;
      function gone() { var e = new Error('abandoned'); e.code = 'abandoned'; return e; }
      S.savePromise = withTimeout(host.runTransaction(function (tx) {
        if (att.dead) throw gone();
        return tx.get(ref).then(function (doc) {
          if (att.dead) throw gone();
          var cd = doc.exists ? (doc.data() || {}) : null;
          var cj = cd && typeof cd.data === 'string' && cd.data ? cd.data : null;
          var r = cd && typeof cd.rev === 'number' ? cd.rev : 0;
          var out, outObj = local, conflicts = 0, merged = false;
          var acks = readAcks(cd), landed = acks[CLIENT] ? acks[CLIENT][0] : 0;
          var lb = limboBase(limbo, confirmed, landed);              // 응답을 못 받았던 내 지난 시도가 올라가 있었는가
          if (cj === known && !lb) out = localJson;                  // 서버본이 내가 아는 그대로 → 내 화면 전체
          else if (cj === null) return { skipped: 'deleted' };       // 다른 곳에서 지웠다(초기화)
          else {                                                     // 그사이 바뀜 → 내가 바꾼 항목만 얹는다
            var co; try { co = JSON.parse(cj); } catch (e) { return { skipped: 'corrupt' }; }
            var st = { conflicts: 0 }, dd = lb ? diff(lb, local) : d;   // 이미 올라간 변경은 빼고 그 뒤에 고친 것만
            outObj = dd ? patch(co, dd, local, st) : co; conflicts = st.conflicts; merged = true;
            out = eq(outObj, local) ? localJson : JSON.stringify(outObj);
          }
          if (!allowD && cj && host.richness) {
            var oR = host.richness(cj), nR = host.richness(out);
            if (oR >= 8 && nR < Math.ceil(oR * 0.5)) return { skipped: 'destructive', oldR: oR, newR: nR };
          }
          if (out === cj) return { final: cj, rev: r, wrote: false, merged: merged, conflicts: conflicts };
          acks[CLIENT] = [seq, r + 1];
          for (var ak in acks) if (has(acks, ak) && r + 1 - acks[ak][1] > 200) delete acks[ak];   // 오래전에 쓰고 떠난 화면의 기록은 지운다
          var payload = { data: out, name: host.name ? host.name(outObj) : '', rev: r + 1, writer: CLIENT, acks: JSON.stringify(acks), updatedAt: host.serverTimestamp() };
          if (extra) for (var k in extra) if (has(extra, k)) payload[k] = extra[k];
          att.sent = true;
          tx.set(ref, payload, { merge: true });
          return { final: out, rev: r + 1, wrote: true, merged: merged, conflicts: conflicts };
        });
      }), C.txTimeoutMs, 'save').then(function (res) {
        if (my !== token) return 'closed';
        S.saving = false; S.saveSeq++;
        if (res.skipped) {
          S.retry = 0; S.saveStart = 0; disarm();
          if (res.skipped === 'deleted') { S.pending = { json: null, rev: 0, legacy: true }; notice('remote-deleted', {}); pump(); return 'blocked'; }
          S.held = { why: res.skipped, oldR: res.oldR, newR: res.newR };
          if (res.skipped === 'destructive') console.warn('[CharSync] 내용이 크게 줄어든 저장을 보류', res);
          refresh();
          return 'blocked';
        }
        S.retry = 0; S.saveStart = 0; S.lastError = null; S.escaped = false; disarm();
        S.rev = res.rev; S.base = local;
        S.confirmed = seq; S.limbo = [];                              // 이보다 앞선 시도는 이제 올라갈 수 없다
        if (res.wrote) stats.writes++;
        if (res.merged) stats.merges++;
        if (res.final === localJson) {
          S.cloudJson = res.final;                                   // 화면이 서버본을 온전히 담고 있다
          if (S.pending && (S.pending.json === res.final || (!S.pending.legacy && S.pending.rev <= res.rev))) S.pending = null;
        } else {
          S.pending = { json: res.final, rev: res.rev, legacy: false, landed: seq };   // 상대 변경이 섞인 판 → 화면에 올려야 한다
        }
        if (res.conflicts) { stats.conflicts += res.conflicts; notice('conflict', { count: res.conflicts }); }
        if (host.onSaved) { try { host.onSaved(res.merged ? null : local); } catch (e) {} }
        refresh();
        pump();
        if (S.wantSave) { S.wantSave = false; schedule(delay()); }
        return 'saved';
      }, function (err) {
        att.dead = true;
        if (my !== token) return 'closed';
        S.saving = false; S.saveSeq++;
        if (att.sent) { S.limbo.push({ seq: seq, local: local, d: d }); if (S.limbo.length > 6) S.limbo.shift(); }   // 올라갔는지 모른다
        if (allowD) S.allowDestructive = true;
        stats.failures++;
        S.retry++; S.lastError = err;
        var wait = C.retryDelays[Math.min(S.retry - 1, C.retryDelays.length - 1)];
        console.warn('[CharSync save] 실패 — ' + wait + 'ms 뒤 다시', err);
        S.retryTimer = setTimeout(function () { if (my !== token || !S) return; S.retryTimer = null; save(); }, wait);
        status('retry', { attempt: S.retry, wait: wait, error: err });
        pump();
        return 'failed';
      });
      return S.savePromise;
    }

    // 지금 바로 끝까지 저장. true = 서버에 다 올라감(또는 올릴 것이 없음)
    function flush(o) {
      if (!S || S.phase !== 'ready') return Promise.resolve(true);
      if (o && o.allowDestructive) S.allowDestructive = true;
      S.quiet = false;
      return save().then(function (r) { return r === 'clean' || r === 'saved' || r === 'closed'; });
    }

    // ── 저장이 늦을 때 화면 붙잡기 ──
    function arm() {
      if (!S || S.stallTimer || !shared()) return;
      var my = token;
      S.stallTimer = setInterval(function () {
        if (my !== token || !S) return;
        if (!S.saveStart) return disarm();
        var el = now() - S.saveStart;
        if (el >= C.stallMs && !S.escaped) block({ kind: 'saving', elapsed: el, canEscape: el >= C.stallEscapeMs, attempt: S.retry, error: S.lastError });
      }, Math.min(500, Math.max(20, Math.round(C.stallMs / 4))));
    }
    function disarm() {
      if (!S) return;
      if (S.stallTimer) { clearInterval(S.stallTimer); S.stallTimer = null; }
      block(null);
    }
    // 붙잡은 화면에서 「연결 없이 계속 쓰기」 — 다음 저장이 성공할 때까지 다시 붙잡지 않는다(연결되면 병합)
    function escape() { if (!S) return; S.escaped = true; block(null); }
    function retryNow() { if (!S || S.phase !== 'ready' || S.saving) return; save(); }

    // ── 감시: 미저장 변경, 미뤄 둔 적용, 서버본 대조 ──
    function onTick() {
      if (!S || S.phase !== 'ready') return;
      S.ticks++;
      if (S.hold) { if (now() - S.hold < C.holdMaxMs) return; hold(false); }
      pump();
      var idle = !S.saving && !S.applying && !S.saveTimer && !S.retryTimer && !S.held;
      if (idle && (!host.canApply || host.canApply()) && !(S.quiet && act() === S.actAtBase) && diff(S.base, snap())) {
        if (++S.dirtyTicks >= 2) { S.dirtyTicks = 0; S.quiet = false; schedule(0); }   // save() 를 부르지 않고 바뀐 것을 잡아낸다
      } else S.dirtyTicks = 0;
      if (S.ticks % C.verifyEvery === 0 && (!host.visible || host.visible())) verify(false);
    }

    function verify(force) {
      if (!S || S.phase !== 'ready' || S.verifying) return Promise.resolve(false);
      if (!force && (S.saving || S.applying)) return Promise.resolve(false);
      var my = token, seq = S.saveSeq;
      S.verifying = true;
      return withTimeout(S.ref.get({ source: 'server' }), C.verifyTimeoutMs, 'verify').then(function (doc) {
        if (my !== token || !S) return false;
        S.verifying = false; S.lastVerify = now();
        if (S.fromCache) { S.fromCache = false; }
        if (seq !== S.saveSeq || S.saving) return false;      // 읽는 사이 내가 저장했다 → 이 판은 옛것일 수 있다
        onDoc(doc, true);
        refresh();
        return true;
      }, function (e) {
        if (my !== token || !S) return false;
        S.verifying = false;
        return false;
      });
    }

    // 화면이 돌아왔거나 연결이 돌아왔을 때: 밀린 저장을 바로 다시 시도하고 서버본과 대조
    function wake() {
      if (!S || S.phase !== 'ready') return;
      if (S.retryTimer) { clearTimeout(S.retryTimer); S.retryTimer = null; save(); }
      verify(false);
    }

    // 화면을 통째로 갈아 끼우는 작업(캐릭터 가져오기) 동안 저장과 받은 변경의 적용을 멈춘다
    // — 반쯤 바뀐 화면이 서버에 올라가거나, 받은 판이 작업 도중의 화면을 덮지 않게. 풀면 밀린 것을 처리한다.
    function hold(on) {
      if (!S) return;
      if (on) {
        if (!S.hold) S.hold = now();
        if (S.saveTimer) { clearTimeout(S.saveTimer); S.saveTimer = null; S.wantSave = true; }
        return;
      }
      if (!S.hold) return;
      S.hold = 0;
      if (S.wantSave && !S.saving && !S.applying) { S.wantSave = false; S.quiet = false; schedule(0); }
      pump();
    }

    function close(o) {
      if (!S) return Promise.resolve(true);
      if (!(o && o.flush) || S.phase !== 'ready') { teardown(); return Promise.resolve(true); }
      return flush().then(function (ok) {
        if (!ok && o.strict) return false;      // 저장하지 못했다 → 닫지 않고 호출한 쪽이 정한다
        teardown();
        return ok;
      });
    }

    function state() {
      if (!S) return { phase: 'closed', stats: stats };
      return { phase: S.phase, status: S.status, rev: S.rev, saving: S.saving, applying: S.applying, pending: !!S.pending,
               dirty: S.phase === 'ready' ? !!diff(S.base, snap()) : false, shared: shared(), sessionId: S.sessionId,
               unsaved: !!(S.saving || S.saveTimer || S.retryTimer || S.wantSave),   // 서버에 아직 올라가지 않은 내 변경이 있다
               held: S.held || null, retry: S.retry, listenerOk: S.listenerOk, fromCache: S.fromCache, stats: stats, client: CLIENT };
    }

    return { open: open, close: close, touch: touch, flush: flush, verify: function () { return verify(true); },
             wake: wake, escape: escape, retryNow: retryNow, state: state, hold: hold,
             isOpen: function () { return !!S && S.phase === 'ready'; },
             // 지금 열린 문서(없으면 null) — 초기화처럼 문서 자체를 다뤄야 하는 곳에서 쓴다
             target: function () { return S ? { ref: S.ref, sessionId: S.sessionId, shared: shared() } : null; } };
  }

  var api = { create: create, diff: diff, patch: patch, eq: eq, clone: clone, canon: canon };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CharSyncCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
