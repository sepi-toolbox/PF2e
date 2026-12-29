// 장비 자료 전체(닫힌 책까지)에서 셀 횟수와 담긴 주문을 읽어 본다. 배급품·탄약처럼 쓰면 없어지는 것은 빠져야 한다.  node tools/gear_uses_audit_test.mjs ; DUMP=1 집계
import { launch, openPage } from './oracle/lib.mjs'; import assert from 'node:assert/strict';
const b = await launch(), wait = ms => new Promise(r => setTimeout(r, ms));
try {
  const { p } = await openPage(b), errs = []; p.on('pageerror', e => errs.push(e.message)); const ev = (f, ...a) => p.evaluate(f, ...a);
  await p.waitForFunction(() => typeof catalogsReady === 'function' && catalogsReady() && _loadComplete, { timeout: 60000 });
  await ev(() => { try { selectMode('player'); } catch (e) {} state.selectedClass = PF2eClass.getClassLegacy('wizard'); applyClassDefaults(state.selectedClass); document.getElementById('f-level').value = 5; onLevelChange(); });
  // 전 품목: 오류 없이 읽히고, 빼야 할 것은 빠진다
  const all = await ev(async () => { const o = { n: 0, cnt: 0, sub: 0, staff: 0, empty: [], unlinked: [], pick: [], bad: [], L: {} }; for (const it of await (await fetch('data/store/equipment.json')).json()) { const d = PF2eEquip.toLegacy(it), e = { name: d.name_ko, qty: 1, _data: d }; o.n++;
    const t = GearUses.tracks(e), s = GearUses.spells(e), slug = it.system.slug, tr = it.system.traits?.value || []; if (t.length) o.cnt++; if (s) o.sub++; for (const x of t) { o.L[x.label] = (o.L[x.label] || 0) + 1; if (!x.label || !(x.max > 0) || /undefined|-/.test(x.label)) o.bad.push(slug + ':' + x.label); }
    if (it.type === 'consumable' && !tr.includes('wand') && t.length) o.bad.push('소모품 ' + slug); if (it.type === 'ammo' && t.length) o.bad.push('탄약 ' + slug);
    if (tr.includes('staff')) { o.staff++; if (!s?.list.length) o.empty.push(slug); } if (s && !s.pick) for (const x of s.list) if (!x.id) o.unlinked.push(slug + ':' + x.name); if (s && !s.pick && !s.list.length) o.empty.push(slug); if (s?.pick) o.pick.push(slug + ':' + s.rank); if (s && !s.pick && s.list.some(x => x.ranks.some(r => !(r >= 0 && r <= 10)))) o.bad.push('랭크 ' + slug); }
    return o; });
  if (process.env.DUMP) { const L = Object.entries(all.L).sort((a, b) => b[1] - a[1]); console.log(JSON.stringify({ ...all, L: L.slice(0, 260) })); }
  assert.deepEqual(all.bad, []); assert.ok(all.cnt > 1500, all.cnt); assert.deepEqual(errs, []); console.log('ok', all.n, '횟수', all.cnt, '주문', all.sub, '지팡이', all.staff, '목록 빔', all.empty.join(), '링크 없는 이름', all.unlinked.length);
} catch (e) { console.log('실패', e.stack.split('\n').slice(0, 40).join('\n')); process.exitCode = 1; } finally { await Promise.race([b.close(), wait(4000)]); b.process()?.kill('SIGKILL'); }
process.exit();
