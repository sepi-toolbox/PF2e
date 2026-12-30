// Foundry 캐릭터 파일 가져오기(cs_import.js) 시험 — 주문·룬·가방·동전·선택의 답이 든 경우.
//   tools/oracle/actors/<이름>.json (Foundry의 「데이터 내보내기」 파일을 줄인 것)을 앱에서 가져온 뒤,
//   ① 화면 수치를 Foundry 수치(<이름>.check.json)와, ② 소지품·룬·동전·주문·언어·지식을 파일 내용과 맞댄다.
//   표본 80개의 수치 대조는 app_screen_test.mjs --import 가 한다.
// 사용(dev 폴더에서): sh tools/oracle/serve.zsh 뒤  node tools/import_test.mjs [--id P-fighter] [--rows]
import fs from 'fs'; import path from 'path';
import { launch, openPage, HERE } from './oracle/lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : (process.argv[i + 1] || true); };
const only = arg('--id'), rowsOut = process.argv.includes('--rows');
const DIR = path.join(HERE, 'actors');
const names = fs.readdirSync(DIR).filter(f => f.endsWith('.check.json')).map(f => f.replace('.check.json', '')).filter(n => !only || only === true || n.startsWith(only)).sort();
const b = await launch(); const { p, log } = await openPage(b);
let ok = 0, bad = 0, clean = 0; const t0 = Date.now();
const row = (name, key, got, want, list) => { const same = JSON.stringify(got) === JSON.stringify(want); if (same) ok++; else { bad++; list.push(' ✘ ' + name + ' ' + key + ' ' + JSON.stringify(got) + ' → ' + JSON.stringify(want)); } };
for (const name of names) {
  const actor = JSON.parse(fs.readFileSync(path.join(DIR, name + '.json'), 'utf8')), chk = JSON.parse(fs.readFileSync(path.join(DIR, name + '.check.json'), 'utf8'));
  const r = await p.evaluate(async (actor) => {
    const spec = PFImport.parse(actor); let rep;
    try { rep = await PFImport.apply(actor); } catch (e) { return { err: e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 4).join(' | ') }; }
    const el = id => document.getElementById(id);
    const num = id => { const e = el(id); if (!e) return null; const t = (e.tagName === 'INPUT' || e.tagName === 'SELECT') ? e.value : e.textContent; const n = parseInt(String(t).replace('+', ''), 10); return Number.isFinite(n) ? n : null; };
    const s = { hp: num('hp-max'), ac: num('val-ac'), fort: num('val-fort'), ref: num('val-ref'), will: num('val-will'), perception: num('val-perc'), classDC: num('val-classdc'), skills: {} };
    SKILLS.filter(x => !x.isLore).forEach(x => { s.skills[x.id] = num('sk-val-' + x.id); });
    s.cast = { dc: num('spell-dc-val'), atk: num('spell-atk-val') };
    s.strikes = {}; (state.weapons || []).forEach(w => { const slug = w._dbData && w._dbData.id; if (!slug) return; try { s.strikes[slug] = calcWeaponHit(w); } catch (e) {} });
    // 파일에 든 것 가운데 앱에 들어온 것
    const idOf = e => (e && (e._data || e._dbData || {}).id) || null;
    s.gear = {}; (state.equip || []).forEach(e => { if (!e || e._isRune) return; const id = idOf(e); if (id) s.gear[id] = (s.gear[id] || 0) + (parseInt(e.qty, 10) || 1); });
    s.bags = (state.containers || []).map(c => (c.items || []).map(e => idOf(e) + '×' + e.qty).sort().join(','));
    s.runes = (state.weapons || []).filter(w => !w._isShield).map(w => ({ slug: (w._dbData || {}).id, potency: w._potency || 0, striking: w._striking || 0, property: (state.equip || []).filter(e => e && e._isRune && e._attachedTo === w._fromEquip && e._runeData.runeType === 'property').map(e => e._data.id) }));
    s.armorRunes = { potency: state.armorPotency || 0, resilient: state.armorResilient || 0 };
    s.money = collectData().currency; s.languages = (state.languages || []).slice().sort();
    s.prepared = state.preparedSpells; s.signature = state.signatureSpells; s.extra = state.extraCasters;
    s.autoSpells = ['cantrip', 'known'].flatMap(k => (state.spells[k] || []).filter(x => x && x._auto).map(x => x.id));
    s.focus = (state.spells.focus || []).map(x => x.id); s.lores = Array.from(document.querySelectorAll('#lore-list .skill-row')).length;
    s.formulas = (state.formulas || []).length; s.level = getLevel(); s.name = el('f-name').value; s.selects = Array.from(document.querySelectorAll('select')).filter(x => x.offsetParent).length;
    s.core = { has: !!PFBridge.sheet, err: PFBridge.error };
    return { spec, rep: { missing: rep.missing, notes: rep.notes, unanswered: rep.unanswered, counts: rep.counts }, s };
  }, actor);
  if (r.err) { bad++; console.log(' ✘', name, '가져오기 실패:', r.err.slice(0, 400)); continue; }
  const { spec, rep, s } = r, out = [], before = bad;
  // ① Foundry 수치
  for (const k of ['hp', 'ac', 'fort', 'ref', 'will']) row(name, k, s[k], chk[k], out);
  if (chk.classDC != null) row(name, 'classDC', s.classDC, chk.classDC, out);
  for (const k in chk.skills) row(name, 'skill.' + k, s.skills[k], chk.skills[k], out);
  const main = (chk.casting || []).find(c => c.kind === 'prepared' || c.kind === 'spontaneous');
  if (main && !/^Archetype/.test(main.name)) { row(name, 'spellDC', s.cast.dc, main.dc, out); row(name, 'spellAtk', s.cast.atk, main.atk, out); }
  for (const st of (chk.strikes || [])) if (st.slug in s.strikes) row(name, 'strike.' + st.slug, s.strikes[st.slug], st.hit, out);
  // ② 파일 내용: 옮기지 못했다고 알린 것을 뺀 나머지는 모두 들어와 있어야 한다
  row(name, '이름·레벨', [s.name, s.level], [spec.name, spec.level], out);
  const lost = new Set(rep.missing.map(m => m.name.replace(/ ×\d+$/, '')));
  const wantGear = {}; spec.gear.filter(g => !g.container && g.slug && !lost.has(g.name)).forEach(g => { wantGear[g.slug] = (wantGear[g.slug] || 0) + g.qty; });
  row(name, '소지품', Object.entries(s.gear).sort(), Object.entries(wantGear).sort(), out);
  const bagIds = [...new Set(spec.gear.filter(g => g.container).map(g => g.container))];
  row(name, '가방 안', s.bags.slice().sort(), bagIds.map(id => spec.gear.filter(g => g.container === id && !lost.has(g.name)).map(g => g.slug + '×' + g.qty).sort().join(',')).sort(), out);
  const kebab = t => String(t).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  row(name, '무기 룬', s.runes.map(w => [w.slug, w.potency, w.striking, w.property.sort()]).sort(), spec.gear.filter(g => g.type === 'weapon' && !g.container && !lost.has(g.name)).map(g => [g.slug, g.runes.potency, g.runes.striking, g.runes.property.map(kebab).sort()]).sort(), out);
  const worn = spec.gear.find(g => g.type === 'armor' && g.worn);
  row(name, '갑옷 룬', s.armorRunes, { potency: worn ? worn.runes.potency : 0, resilient: worn ? worn.runes.resilient : 0 }, out);
  row(name, '동전', [s.money.pp, s.money.gp, s.money.sp, s.money.cp], [spec.money.pp, spec.money.gp, spec.money.sp, spec.money.cp], out);
  row(name, '언어', s.languages, spec.languages.slice().sort(), out);
  row(name, '지식 수', s.lores >= spec.lores.length, true, out);
  // 주문: 파일의 시전 항목마다, 옮기지 못했다고 알린 것과 앱이 스스로 주는 것을 뺀 주문이 준비 칸(또는 헌신 칸)에 있어야 한다
  const inApp = new Set([].concat(...Object.values(s.prepared || {}).map(a => a || []), s.autoSpells, s.focus, ...Object.values(s.extra || {}).map(d => (d.cantrips || []).map(x => x.id).concat(...Object.values(d.slots || {}).map(a => a.map(x => x.id))))));
  const wantSpells = spec.spells.filter(sp => { const e = spec.entries.find(x => x.id === sp.entry); return e && e.kind !== 'innate' && !lost.has(sp.name); }).map(sp => sp.slug);
  row(name, '주문', wantSpells.filter(x => !inApp.has(x)), [], out);
  row(name, '제조법', s.formulas, spec.formulas.length - rep.missing.filter(m => m.kind === '제조법').length, out);
  row(name, '계산 코어', [s.core.has, s.core.err], [true, null], out);
  row(name, '드롭다운 없음', s.selects, 0, out);
  const flagged = rep.missing.length + rep.notes.length + rep.unanswered.length;
  if (!flagged) clean++;
  console.log((bad === before ? ' ✔ ' : ' ✘ ') + name.padEnd(18), '재주 ' + (rep.counts.feats || 0), '· 선택 ' + (rep.counts.choices || 0), '· 소지품 ' + (rep.counts.gear || 0), '· 주문 ' + (rep.counts.spells || 0),
    flagged ? '| ' + [rep.missing.map(m => m.kind + ' ' + m.name + '(' + m.why + ')').join(', '), rep.notes.join(' / '), rep.unanswered.length ? '안 고른 선택: ' + rep.unanswered.join(', ') : ''].filter(Boolean).join(' | ').slice(0, 500) : '');
  if (out.length && (rowsOut || only)) console.log(out.join('\n')); else if (out.length) console.log(out.slice(0, 4).join('\n'));
}
// ③ 손으로 고친 파일: Foundry에서 직접 만든 캐릭터에만 나오는 것(대표 주문, 6권 밖의 재주·물건, 덤으로 받은 재주, 이름을 적는 지식, 진행 상태)과 잘못된 파일
if (!only || only === true) {
  const A = n => JSON.parse(fs.readFileSync(path.join(DIR, n + '.json'), 'utf8')), out = [], before = bad;
  const a = A('P-fighter-gear'); a.name = '시험 전사';
  a.items.push({ _id: 'x1', name: 'No Such Dedication', type: 'feat', system: { slug: 'no-such-dedication', category: 'class', location: 'class-2', level: { value: 2 }, rules: [] }, flags: {} });
  a.items.push({ _id: 'x2', name: 'Fleet', type: 'feat', system: { slug: 'fleet', category: 'general', location: null, level: { value: 1 }, rules: [] }, flags: {} });
  a.items.push({ _id: 'x3', name: "No Such Bandolier", type: 'equipment', system: { slug: 'no-such-bandolier', quantity: 1, equipped: { carryType: 'worn' }, rules: [] }, flags: {} });
  a.items.push({ _id: 'x4', name: 'Mining Lore', type: 'lore', system: { proficient: { value: 2 }, rules: [] }, flags: {} });
  a.system.attributes.hp.value = 97; a.system.resources.heroPoints.value = 2; a.system.details.xp = { value: 420 };
  const so = A('R-sorcerer-known'); so.items.filter(i => i.type === 'spell' && ['fear', 'dispel-magic'].includes(i.system.slug)).forEach(i => { i.system.location.signature = true; });
  so.items.push({ _id: 'x5', name: 'Herbalism Lore', type: 'lore', system: { proficient: { value: 1 }, rules: [] }, flags: {} });   // 「추가 지식」의 빈 이름에 들어가야 한다
  const r = await p.evaluate(async (a, so, npc) => {
    const o = {};
    const r1 = await PFImport.apply(a);
    o.missing = r1.missing.map(m => m.kind + ':' + m.name).sort(); o.hp = document.getElementById('hp-cur').value + '/' + document.getElementById('hp-max').value; o.hero = document.getElementById('hero-points').value; o.xp = document.getElementById('f-xp').value;
    o.lores = Array.from(document.querySelectorAll('#lore-list .skill-row')).map(r => r.querySelector('.prof-rank-badge').textContent.trim() + ' ' + r.querySelector('.skill-name').textContent.trim().replace(/부여$/, '')).sort();
    const r2 = await PFImport.apply(so);
    o.sig = state.signatureSpells; o.unanswered2 = r2.unanswered; o.lores2 = Array.from(document.querySelectorAll('#lore-list .skill-row')).map(r => r.querySelector('.skill-name').textContent.trim().replace(/부여$/, '')).sort();
    const err = (x) => { try { PFImport.parse(x); return null; } catch (e) { return e.message; } };
    o.errs = [err(npc), err({ success: true, build: {} }), err({ foo: 1 }), err(null)].map(m => !!m && /[가-힣]/.test(m));
    // 옮기다 멈추면 반쯤 만든 캐릭터가 아니라 원래 캐릭터가 남아야 한다
    const keepLv = window.onLevelChange, was = JSON.stringify(collectData());
    window.onLevelChange = function () { throw new Error('시험용 오류'); };
    let failed = false; try { await PFImport.apply(a); } catch (e) { failed = true; }
    window.onLevelChange = keepLv;
    o.rollback = [failed, JSON.stringify(collectData()) === was];
    return o;
  }, a, so, { name: 'x', type: 'npc', system: {}, items: [] });
  row('손본 파일', '옮기지 못한 것', r.missing, ["소지품:No Such Bandolier", '재주:Fleet', '재주:No Such Dedication'], out);
  row('손본 파일', '지금 HP·영웅 점수·경험치', [r.hp, r.hero, r.xp], ['97/148', '2', '420'], out);
  row('손본 파일', '지식', r.lores, ['E 광업', 'T 용병', 'T 전쟁'], out);
  row('손본 파일', '대표 주문', r.sig, { 1: 'fear', 2: 'dispel-magic' }, out);
  row('손본 파일', '이름을 적는 지식', [r.lores2.includes('약초학') || r.lores2.includes('Herbalism'), r.unanswered2.some(x => /지식/.test(x))], [true, false], out);
  row('손본 파일', '잘못된 파일은 한국어로 거절', r.errs, [true, true, true, true], out);
  row('손본 파일', '옮기다 멈추면 원래 캐릭터로', r.rollback, [true, true], out);
  console.log((bad === before ? ' ✔ ' : ' ✘ ') + '손본 파일 7가지'); if (out.length) console.log(out.join('\n'), '\n   ', JSON.stringify(r).slice(0, 600));
}
await b.close();
console.log('== Foundry 파일 가져오기 · 주문·룬·가방 경우 ==');
console.log('  맞은 항목 ' + ok + '/' + (ok + bad), '· 캐릭터', names.length + '개 · 알림 없이 다 옮긴 것', clean, '· 걸린 시간', Math.round((Date.now() - t0) / 1000) + 's');
if (log.length) console.log('페이지 오류:', [...new Set(log)].slice(0, 8).join('\n  '));
process.exit(bad || log.some(l => l.startsWith('PAGEERR')) ? 1 : 0);
