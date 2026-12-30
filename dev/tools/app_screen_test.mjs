// 화면에 나온 수치 ⇔ 정답지(Foundry 수치). 실제 index.html 을 창 없는 크롬으로 열어 표본 저장본을 불러오고, 화면 칸을 읽는다.
//   계산 코어 대조(core_test.mjs)는 코어만 본다. 이 시험은 "화면이 코어 값을 그대로 보여 주는지"를 본다.
// 사용(dev 폴더에서): sh tools/oracle/serve.zsh 로 서빙한 뒤
//   node tools/app_screen_test.mjs [--id fighter-05] [--rows] [--answers]
//   --answers  앱이 묻지 않는 선택에 Foundry 쪽 답을 넣는다 (state.coreChoices)
//   --adopt    (--build 와 함께) 새로 만든 캐릭터가 표본과 다르지만 수치는 Foundry 와 모두 맞으면, 표본의 저장본을 새로 만든 것으로 바꿔 적는다
//              (빌더가 고쳐져 저장되는 값이 달라졌을 때. 재주 구성이 달라져 수치가 어긋나면 바꾸지 않는다)
//   --build    저장본을 불러오지 않고, 같은 설정으로 빈 화면에서 캐릭터를 새로 만든다(계산 코어를 켠 채 빌더가 제대로 도는지). 만든 저장본이 표본과 같은지도 본다
//   --ui       같은 답을 빌더의 선택 칸(_onCoreChoice)으로 하나씩 고른다 — 화면에서 고를 수 있는지까지 확인
//   --import   저장본을 불러오지 않고, 그 표본의 Foundry 캐릭터 파일(tools/oracle/actors/<id>.json)을 가져오기(PFImport.apply)로 넣는다. 선택의 답도 파일에서 읽는다
import fs from 'fs'; import path from 'path';
import { launch, openPage, HERE } from './oracle/lib.mjs';
import { compare, summarize, printSummary, applyExceptions } from './oracle/compare.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : (process.argv[i + 1] || true); };
const only = arg('--id'), doImport = process.argv.includes('--import'), viaUi = !doImport && process.argv.includes('--ui'), doBuild = process.argv.includes('--build'), withAnswers = !doImport && (viaUi || process.argv.includes('--answers'));
const G = path.join(HERE, 'golden');
const EXC = JSON.parse(fs.readFileSync(path.join(HERE, 'exceptions.json'), 'utf8')).exceptions;
const files = fs.readdirSync(G).filter(x => x.endsWith('.json') && (!only || only === true || x.startsWith(only))).sort();

const b = await launch(); let { p, log } = await openPage(b);
const AB_SRC = doBuild ? fs.readFileSync(path.join(HERE, 'ab.js'), 'utf8') : null;
const SAVE_KEYS = ['boosts', 'profs', 'skillProfs', 'feats', 'growth', 'selectedClass', 'selectedSubclass', 'selectedAncestry', 'selectedBackground', 'selectedHeritage', 'classSkillChoices', 'initialChoices', 'deity', 'divineFont', 'sanctification', 'languages', 'spellSlots', 'trainableSkillSlots', 'vision', 'size'];
const read = async (save, answers, cfg, actor) => p.evaluate(async (save, answers, viaUi, cfg, actor) => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let built = null, imp = null;
  if (actor) { const r = await PFImport.apply(actor); built = r.data; imp = { missing: r.missing, notes: r.notes, unanswered: r.unanswered, counts: r.counts }; }
  else if (cfg) { const o = await AB.build(cfg); if (o.error) throw new Error('만들기 실패: ' + o.error); built = o.data; }
  else {
    if (typeof _resetSheetForSwitch === 'function') _resetSheetForSwitch();   // 앞 캐릭터의 잔상 제거(앱이 시트를 바꿀 때 하는 것과 같다)
    loadData(JSON.parse(JSON.stringify(save)));
    await sleep(120);
  }
  state.conditions = {};                       // 표본 저장본에 남은 빈사·무의식(옛 버그)을 걷는다
  const uiMiss = [];
  if (answers && !viaUi) state.coreChoices = answers;
  if (answers && viaUi) {
    recalcAll();
    for (let n = 0; n < 40; n++) {
      const S = PFBridge.current(); if (!S) break; let moved = false;
      for (const c of S.choices) {
        if (c.how != null) continue;
        const a = answers[c.item] && answers[c.item][c.flag]; if (a == null) continue;
        const opts = PFCore.optionsFor(S, c.index);
        if (!opts) { _onCoreChoice(c.index, String(a), true); moved = true; break; }
        const i = opts.findIndex(o => JSON.stringify(o.value) === JSON.stringify(a) || o.slug === a);
        if (i < 0) { if (!uiMiss.includes(c.item + '.' + c.flag)) uiMiss.push(c.item + '.' + c.flag); continue; }
        _onCoreChoice(c.index, String(i)); moved = true; break;   // 답하면 목록이 바뀌므로 처음부터 다시
      }
      if (!moved) break;
    }
    // 매일 고르는 것(임시 숙련 등)은 효과 칸에서 고른다
    const camel = t => String(t).replace(/-([a-z0-9])/g, (m, c) => c.toUpperCase());
    for (const t of ((PFBridge.current() || {}).toggles || [])) {
      if (!t.always || !t.suboptions.length || t.sub != null) continue;
      const a = answers[t.item] && answers[t.item][camel(t.option)]; if (a == null) continue;
      if (t.suboptions.some(o => o.value === a)) _onCoreToggleSub(t.option, a); else uiMiss.push(t.item + '.' + t.option);
    }
  }
  try { buildConditions(); } catch (e) {}
  recalcAll(); await sleep(60); recalcAll();
  const el = id => document.getElementById(id);
  const num = id => { const e = el(id); if (!e) return null; const t = (e.tagName === 'INPUT' || e.tagName === 'SELECT') ? e.value : e.textContent; const n = parseInt(String(t).replace('+', ''), 10); return Number.isFinite(n) ? n : null; };
  const rk = id => { const e = el(id); return e ? (parseInt(e.value || 0, 10) || 0) / 2 : 0; };
  const s = { hp: num('hp-max'), ac: num('val-ac'), fort: num('val-fort'), ref: num('val-ref'), will: num('val-will'), perception: num('val-perc'), classDC: num('val-classdc'), speed: num('speed-display') };
  s.abilities = {}; ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(a => { s.abilities[a] = num('mod-' + a); });
  s.skills = {}; s.skillRanks = {};
  SKILLS.filter(x => !x.isLore).forEach(x => { s.skills[x.id] = num('sk-val-' + x.id); s.skillRanks[x.id] = rk('sk-prof-' + x.id); });
  s.ranks = { fort: rk('prof-fort'), ref: rk('prof-ref'), will: rk('prof-will'), perception: rk('prof-perc'), classDC: rk('prof-classdc'), spellcasting: rk('prof-spatk'),
    attacks: { simple: rk('prof-weapon-simple'), martial: rk('prof-weapon-martial'), advanced: rk('prof-weapon-advanced'), unarmed: rk('prof-weapon-unarmed') },
    defenses: { light: rk('prof-armor-light'), medium: rk('prof-armor-medium'), heavy: rk('prof-armor-heavy'), unarmored: rk('prof-armor-unarmored') } };
  s.casting = (typeof getClassSpellData === 'function' && getClassSpellData()) ? [{ dc: num('spell-dc-val'), atk: num('spell-atk-val'), slots: Object.fromEntries(Object.entries(state.spellSlots || {}).map(([k, v]) => [k, parseInt(v, 10) || 0]).filter(([k, v]) => +k > 0 && v)) }] : [];
  s.focusCast = ((state.spells && state.spells.focus) || []).length ? { dc: num('spell-dc-val-focus'), atk: num('spell-atk-val-focus') } : null;   // 집중 주문 탭의 DC·명중
  s.strikes = {}; (state.weapons || []).forEach(w => { const slug = w._dbData && w._dbData.id; if (!slug) return; let hit = null, dmg = null; try { hit = calcWeaponHit(w); } catch (e) {} try { dmg = calcWeaponDamage(w).str; } catch (e) {} s.strikes[slug] = { mod: hit, dmg }; });
  // 주먹·발톱 등 소지품이 아닌 공격은 무기 탭 카드에 적힌 값을 읽는다
  document.querySelectorAll('#weapons-list .weapon-nat').forEach(c => { const v = c.querySelector('.weapon-stat .stat-val'); if (c.dataset.strike && v) s.strikes[c.dataset.strike] = { mod: parseInt(v.textContent.replace('+', ''), 10), dmg: (c.querySelector('.weapon-stat-dmg') || { dataset: {} }).dataset.dmg || null }; });
  s.lores = Array.from(document.querySelectorAll('#lore-list .skill-row')).map(r => ({ rank: 'UTEML'.indexOf(r.querySelector('.prof-rank-badge').textContent.trim()), mod: parseInt(r.querySelector('.skill-total').textContent.replace('+', ''), 10), name: r.querySelector('.skill-name').textContent.trim() }));
  s.sensesText = (el('char-senses') || {}).textContent || ''; s.bulk = (el('bulk-total') || {}).textContent; s.size = (el('char-size') || {}).textContent;
  // 화면에 글자로 나오는 것: 부피, 크기, 감각, 그 밖의 이동 속도, 저항·약점·면역
  const G = (typeof PF2eAnc !== 'undefined' && PF2eAnc._glossary) || null;
  const SPK = { '등반': 'climb', '수영': 'swim', '비행': 'fly', '굴착': 'burrow' };
  s.screen = {
    bulk: parseFloat((el('bulk-total') || {}).textContent), enc: num('bulk-max'), size: String(s.size || '').trim(),
    sizeKo: Object.fromEntries(['tiny', 'sm', 'med', 'lg', 'huge', 'grg'].map(k => [k, (G && G.sizeKo && G.sizeKo(k)) || k])),
    senses: (s.sensesText && s.sensesText !== '—') ? s.sensesText.split(', ').length : 0,
    speeds: Object.fromEntries(Array.from((el('extra-speeds') || { children: [] }).children).map(d => [SPK[d.children[0].textContent.trim()] || d.children[0].textContent.trim(), parseInt(d.children[1].textContent, 10)])),
    focus: num('fp-max') || 0,
    riw: (el('resistances-display') && el('resistances-display').style.display !== 'none') ? el('resistances-list').querySelectorAll('.iwr-item').length : 0,
  };
  s.core = (typeof PFBridge !== 'undefined') ? { on: PFBridge.enabled, has: !!PFBridge.sheet, err: PFBridge.error, unanswered: PFBridge.sheet ? PFBridge.sheet.ledger.unanswered.map(u => u.item + '.' + u.flag) : [], uiMiss } : null;
  s.built = built; s.imp = imp;
  try { return JSON.parse(JSON.stringify(s)); } catch (e) { return { serr: String(e) }; }
}, save, answers, viaUi, cfg || null, actor || null);

const doAdopt = process.argv.includes('--adopt'), adopted = [];
const all = [], keyCount = {}, saveDiff = [], impStat = { n: 0, flagged: [], diff: [] }; let coreOff = 0; const t0 = Date.now();
for (const f of files) {
  const g = JSON.parse(fs.readFileSync(path.join(G, f), 'utf8'));
  let answers = null;
  if (withAnswers) { answers = {}; for (const c of (g.foundry.choices || [])) { const i = c.indexOf('='); try { answers[c.slice(0, i)] = JSON.parse(c.slice(i + 1)); } catch (e) {} } }
  if (doBuild) { await p.close().catch(() => {}); ({ p, log } = await openPage(b)); await p.evaluate(AB_SRC); }
  // 새로 만들 때는 표본을 만들 때 고른 재주(picked)를 그대로 고른다
  const actor = doImport ? JSON.parse(fs.readFileSync(path.join(HERE, 'actors', g.id + '.json'), 'utf8')) : null;
  let s; try { s = actor ? await read(g.save, null, null, actor) : await read(g.save, answers, doBuild ? Object.assign({}, g.cfg, { feats: Object.assign(Object.fromEntries((g.picked || []).map(x => [x.L + ':' + x.key, x.id])), g.cfg.feats || {}) }) : null); } catch (e) { console.log('오류', g.id, String(e.message).slice(0, 300)); all.push({ id: g.id, rows: compare({}, g.foundry.stats) }); continue; }
  if (!s || s.serr) { console.log('읽기 실패', g.id, s && s.serr); continue; }
  if (s.core && s.core.uiMiss && s.core.uiMiss.length) console.log('  ⚠', g.id, '화면에서 고를 수 없던 선택:', s.core.uiMiss.join(', '));
  if (doImport && s.imp) {
    const im = s.imp; impStat.n++;
    if (im.missing.length || im.notes.length || im.unanswered.length) { impStat.flagged.push(g.id); console.log('  ·', g.id, [im.missing.map(m => m.kind + ' ' + m.name + '(' + m.why + ')').join(', '), im.notes.join(' / '), im.unanswered.length ? '안 고른 선택: ' + im.unanswered.join(', ') : ''].filter(Boolean).join(' | ').slice(0, 700)); }
    // 가져온 캐릭터가 표본의 저장본과 같은가(같은 캐릭터를 내보냈다 들여온 것이므로 같아야 한다). 기술을 올린 레벨은 Foundry가 적어 두지 않아 달라질 수 있다 → 따로 센다
    //   언어는 표본이 혈통의 기본 언어를 빠뜨리고 만들어졌다(가져온 쪽이 Foundry와 같다). 배경이 준 재주 칸 표시(bgSkillFeat)와 빈 선택 칸("")도 만든 순서에 따라 달라지는 흔적이라 견주지 않는다.
    const norm = v => JSON.stringify(v, (k, x) => (k === 'desc' || k === 'img' || k === '_doc') ? undefined : (Array.isArray(x) && k === 'chosenFixedSkills') ? x.filter(Boolean) : x);
    const strip = gr => { const o = {}; for (const L in (gr || {})) { const c = Object.assign({}, gr[L]); delete c.skillIncrease; delete c.skillTraining; delete c.bgSkillFeat; const t = {}; Object.keys(c).sort().forEach(k => { t[k] = c[k]; }); if (Object.keys(t).length) o[L] = t; } return o; };
    const diff = SAVE_KEYS.filter(k => k !== 'profs' && k !== 'spellSlots' && k !== 'languages' && (k === 'growth' ? norm(strip(s.built[k])) !== norm(strip(g.save[k])) : norm(s.built[k]) !== norm(g.save[k])));
    if (diff.length) { impStat.diff.push(g.id); console.log('  ≠', g.id, '표본 저장본과 다른 항목:', diff.join(', ')); if (only && only !== true) { const walk = (x, y, pth, out) => { if (out.length > 12) return; if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set(Object.keys(x).concat(Object.keys(y)))) walk(x[k], y[k], pth + '.' + k, out); } else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(pth + ': 가져옴 ' + JSON.stringify(x) + ' ≠ 표본 ' + JSON.stringify(y)); };
        for (const k of diff) { const out = []; walk(JSON.parse(norm(k === 'growth' ? strip(s.built[k]) : s.built[k]) || 'null'), JSON.parse(norm(k === 'growth' ? strip(g.save[k]) : g.save[k]) || 'null'), k, out); console.log('    ' + out.join('\n    ').slice(0, 1500)); } } }
  }
  if (doBuild && s.built) {
    const flatMax = x => { let n = 0; while (x && typeof x === 'object' && n++ < 200) x = x.max; return parseInt(x) || 0; };   // 표본의 주문 슬롯은 옛 버그로 한 겹 더 싸여 있다
    const norm = v => JSON.stringify(v, (k, x) => (k === 'desc' || k === 'img' || k === '_doc') ? undefined : (k === 'max' && x && typeof x === 'object') ? flatMax(x) : x);
    const noAc = o => { const c = Object.assign({}, o); delete c.ac; return c; };   // profs.ac 는 입은 갑옷의 숙련을 베껴 둔 값: 이제 새 계산을 따른다(표본은 옛 계산)
    const diff = SAVE_KEYS.filter(k => k === 'profs' ? norm(noAc(s.built[k])) !== norm(noAc(g.save[k])) : norm(s.built[k]) !== norm(g.save[k]));
    if (diff.length) {
      // 만든 캐릭터가 표본과 다르면(예: 지능 계산이 고쳐져 훈련 기술이 하나 늘어남) Foundry 정답과 견줄 수 없다 → 따로 센다
      saveDiff.push(g.id); console.log('  ≠', g.id, '만든 캐릭터가 표본과 다름:', diff.join(', '));
      if (only && only !== true) for (const k of diff) console.log('    ', k, '\n      지금:', norm(s.built[k]).slice(0, 400), '\n      표본:', norm(g.save[k]).slice(0, 400));
      if (!doAdopt) continue;
      s._adopt = true;
    }
  }
  if (!(s.core && s.core.has)) { coreOff++; console.log('  ⚠', g.id, '계산 코어가 돌지 않음', s.core && s.core.err ? String(s.core.err).slice(0, 300) : ''); }
  // 감각·언어 등은 코어 대조가 본다. 여기서는 화면 칸으로 읽을 수 있는 항목만(주문 슬롯은 주문 탭 값).
  let rows = compare(s, g.foundry.stats);
  // 지식: 등급:수정치 묶음
  const want = Object.values(g.foundry.stats.lores || {}).map(x => x.rank + ':' + x.mod).sort().join(','), got = s.lores.map(x => x.rank + ':' + x.mod).sort().join(',');
  rows.push({ group: '지식', key: 'lores', got, want, ok: got === want });
  if (s.screen) {
    const e = g.foundry.stats, sc = s.screen, add = (key, got, want) => rows.push({ group: '화면 표시', key, got, want, ok: JSON.stringify(got) === JSON.stringify(want) });
    if (e.bulk) { add('bulk', [sc.bulk, sc.enc], [Math.round((e.bulk.value + e.bulk.light / 10) * 10) / 10, e.bulk.enc]); }
    add('screen.size', sc.size, sc.sizeKo[e.size] || e.size);
    add('screen.senses', sc.senses, (e.senses || []).length);
    add('screen.speeds', Object.entries(sc.speeds).sort(), Object.entries(e.speeds || {}).filter(([k]) => k !== 'land' && k !== 'travel').sort());
    add('screen.focus', sc.focus, e.focus || 0);
    add('screen.riw', sc.riw, (e.resist || []).length + (e.weak || []).length + (e.immune || []).length);
  }
  rows = applyExceptions(g.id, rows, EXC);
  if (s._adopt) {   // 표본과 다르게 만들어진 것: 수치가 모두 맞을 때만 표본의 저장본을 바꾼다. 전체 집계에는 넣지 않는다
    const badRows = rows.filter(r => !r.ok);
    const have = new Set(Object.values(s.built.feats || {}).flatMap(a => (a || []).map(f => f.id)));
    for (const x of (g.picked || [])) if (!have.has(x.id)) badRows.push({ key: '고른 재주 ' + x.id, got: '없음', want: x.en });
    if (!badRows.length) { const fp = path.join(G, g.id + '.json'); const raw = fs.readFileSync(fp, 'utf8'); g.save = JSON.parse(JSON.stringify(s.built)); fs.writeFileSync(fp, JSON.stringify(g) + (raw.endsWith('\n') ? '\n' : '')); adopted.push(g.id); saveDiff.pop(); console.log('    → 수치 ' + rows.length + '개가 모두 맞아 표본의 저장본을 바꿔 적음'); }
    else console.log('    → 수치가 다른 곳이 있어 바꾸지 않음:', badRows.slice(0, 6).map(r => r.key + ' ' + JSON.stringify(r.got) + '≠' + JSON.stringify(r.want)).join(', '));
    continue;
  }
  all.push({ id: g.id, rows });
  for (const r of rows) if (!r.ok) { const k = r.key.replace(/^(skill|skillRank|strike|dmg)\..*/, '$1.*'); (keyCount[k] = keyCount[k] || []).push(g.id); if (only && only !== true || process.argv.includes('--rows')) console.log(' ✘', g.id, r.key, JSON.stringify(r.got), '→', JSON.stringify(r.want)); }
  if (only && only !== true) console.log(JSON.stringify(s.core), s.sensesText, '| 부피', s.bulk, '| 크기', s.size, '| 지식', JSON.stringify(s.lores));
}
await b.close();
const sum = summarize(all); printSummary(sum, '화면(계산 코어)' + ' ⇔ Foundry' + (withAnswers ? ' · 선택 답 넣음' : '') + (doBuild ? ' · 새로 만들기' : '') + (doImport ? ' · Foundry 파일 가져오기' : ''));
if (doImport) console.log('  가져온 캐릭터', impStat.n + '/' + files.length, '· 표본 저장본과 같은 것', impStat.n - impStat.diff.length, '· 옮기지 못한 것이나 확인할 점이 나온 것', impStat.flagged.length);
if (adopted.length) console.log('  표본의 저장본을 바꿔 적은 것:', adopted.join(' '));
if (doBuild) console.log('  표본과 똑같이 만들어진 캐릭터', files.length - saveDiff.length + '/' + files.length + (saveDiff.length ? ' · 다르게 만들어져 대조에서 뺀 것: ' + saveDiff.join(' ') : ''));
console.log('  걸린 시간', Math.round((Date.now() - t0) / 1000) + 's ·', files.length, '개' + (coreOff ? ' · 코어 미동작 ' + coreOff : ''));
for (const [k, v] of Object.entries(keyCount).sort((a, c) => c[1].length - a[1].length)) console.log(' ', k, v.length, [...new Set(v)].slice(0, 8).join(' '));
if (log.length) console.log('페이지 오류:', [...new Set(log)].slice(0, 8).join('\n  '));
process.exit(sum.bad || coreOff ? 1 : 0);
