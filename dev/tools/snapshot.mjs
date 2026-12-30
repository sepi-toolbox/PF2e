// 코드 정리 전후 대조: 정답지 캐릭터를 시트에 올려 모든 탭의 화면과 저장 결과를 파일로 뜨고, 단추를 하나씩 눌러 오류와 열린 창을 적는다.
// 겉모습이 바뀌면 안 되는 정리를 할 때 쓴다. 정리 전 판과 정리 뒤 판을 다른 포트로 띄우고 각각 뜬 다음 --diff 로 견준다.
//   PF_PORT=8898 node tools/snapshot.mjs <폴더> [--mobile] [--crawl [--deep]] [--ids wizard-10,T-gear] [--shard 0/4]     --deep 는 열린 창 안의 단추까지 누른다
//   node tools/snapshot.mjs --diff <앞 폴더> <뒤 폴더>
import fs from 'fs'; import path from 'path'; import { launch, openPage, HERE } from './oracle/lib.mjs';
const A = process.argv.slice(2), has = k => A.includes(k), val = k => A[A.indexOf(k) + 1];
if (A[0] === '--diff') {
  const [, a, b] = A; let bad = 0; const names = [...new Set([...fs.readdirSync(a), ...fs.readdirSync(b)])].filter(f => f.endsWith('.json')).sort();
  for (const f of names) {
    if (!fs.existsSync(path.join(a, f)) || !fs.existsSync(path.join(b, f))) { console.log('한쪽에만 있음', f); bad++; continue; }
    const x = JSON.parse(fs.readFileSync(path.join(a, f))), y = JSON.parse(fs.readFileSync(path.join(b, f)));
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
      const p = JSON.stringify(x[k]) || '', q = JSON.stringify(y[k]) || ''; if (p === q) continue; bad++;
      let i = 0; while (p[i] === q[i]) i++; if (bad <= 40) console.log(`${f} [${k}]\n  앞: ${p.slice(Math.max(0, i - 60), i + 140)}\n  뒤: ${q.slice(Math.max(0, i - 60), i + 140)}`);
    }
  }
  console.log(names.length, '개 파일, 다른 곳', bad); process.exit(bad ? 1 : 0);
}
const out = A[0], [si, sn] = (has('--shard') ? val('--shard') : '0/1').split('/').map(Number); fs.mkdirSync(out, { recursive: true });
const G = path.join(HERE, 'golden'), tag = has('--mobile') ? 'm' : 'pc';
let ids = fs.readdirSync(G).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
if (has('--crawl')) ids = ['wizard-10', 'cleric-05', 'fighter-15', 'druid-10', 'sorcerer-05', 'witch-10', 'rogue-20', 'champion-05'];
if (has('--ids')) ids = val('--ids').split(',');
if (!has('--deep')) ids = ids.filter((_, i) => i % sn === si);
const b = await launch();
b.on('targetcreated', async t => { const p = await t.page().catch(() => null); if (p) await p.evaluateOnNewDocument(() => { let s = 1; window.__seed = () => { s = 1; }; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }).catch(() => {}); });
const { p, log } = await openPage(b);
p.on('console', m => { if (/^warn/.test(m.type())) log.push('WARN ' + m.text().slice(0, 200)); });   // 앱이 잡아서 삼킨 오류도 본다
await p.setViewport(has('--mobile') ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1300, height: 900 });
if (has('--mobile')) {   // 휴대폰 화면으로 바꾸면 크롬이 페이지를 다시 연다: 첫 화면을 다시 지나간다
  await new Promise(r => setTimeout(r, 1500)); await p.waitForFunction(() => typeof catalogsReady === 'function' && typeof selectMode === 'function', { timeout: 60000 });
  await p.evaluate(() => selectMode('player')); await p.waitForFunction(() => catalogsReady() && _loadComplete, { timeout: 60000 }); await new Promise(r => setTimeout(r, 1200));
}
await p.evaluate(() => PF2eAction.init()); await new Promise(r => setTimeout(r, 300));   // 행동 목록은 나중에 받아 그린다. 다 받은 뒤에 떠야 첫 캐릭터가 매번 같다
await p.evaluate(() => {
  window.__load = async d => {
    try { closeModal(); } catch (e) {} document.querySelectorAll('#chip-menu,#pfimport-modal').forEach(n => n.remove());
    __seed && __seed(); _resetSheetForSwitch(); loadData(structuredClone(d)); recalcAll(); await new Promise(r => setTimeout(r, 90));
  };
  window.__html = n => n ? n.outerHTML.replace(/\?v=[\d.]+/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/ style=""/g, '').replace(/\s+/g, ' ') : '';
  window.__tabs = () => [...new Set([...document.querySelectorAll('#right-tabs .tab')].filter(t => t.offsetWidth).map(t => t.dataset.tab))];
  window.__windows = () => [...document.body.children].filter(n => !['SCRIPT', 'STYLE'].includes(n.tagName) && n.id !== 'app-layout' && n.offsetHeight > 0).map(n => (n.id || n.className) + ' ' + n.innerText.replace(/\s+/g, ' ').slice(0, 1500));
});
await p.evaluate(() => { window.__inner = () => [...document.body.children].filter(n => !['SCRIPT', 'STYLE'].includes(n.tagName) && n.id !== 'app-layout' && n.offsetHeight > 0).flatMap(w => [...w.querySelectorAll('[onclick],button,.opt-row,[data-gear]')]).filter(n => n.offsetWidth); });
const deepSeen = new Set(); let dn = 0;
const values = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('input[id],select[id],textarea[id]')].map(n => [n.id, n.type === 'checkbox' ? n.checked : n.value])));
let n = 0;
for (const id of ids) {
  const gf = path.join(G, id + '.json'), o = {};   // 정답지에 없으면 Foundry에서 내보낸 액터(장비가 많다)를 불러와 쓴다
  const save = fs.existsSync(gf) ? JSON.parse(fs.readFileSync(gf)).save : await p.evaluate(async a => { _resetSheetForSwitch(); await PFImport.apply(a); document.querySelectorAll('#pfimport-modal').forEach(n => n.remove()); return JSON.parse(JSON.stringify(collectData())); }, JSON.parse(fs.readFileSync(path.join(HERE, 'actors', id + '.json'))));
  log.length = 0;
  if (!has('--crawl')) {
    await p.evaluate(d => __load(d), save);
    o.save = await p.evaluate(() => collectData()); o.values = await values();
    await p.evaluate(() => { for (const t of __tabs()) switchTab(t); });   // 재주 칸은 탭을 열 때 그린다. 한 바퀴 돌아 앞 캐릭터의 내용이 안 남게 한다
    for (const t of await p.evaluate(() => __tabs())) o['tab ' + t] = await p.evaluate(t => { switchTab(t); return __html(document.getElementById('app-layout')); }, t);
    o.errors = [...log];
  } else {
    await p.evaluate(d => __load(d), save);
    for (const t of await p.evaluate(() => __tabs())) {
      const keys = await p.evaluate(t => { switchTab(t); const seen = {}; return [...document.querySelectorAll('#app-layout [onclick],#app-layout button,#app-layout [data-act]')].filter(n => n.offsetWidth && getComputedStyle(n).visibility !== 'hidden').map((n, i) => { const c = (n.getAttribute('onclick') || n.className + '#' + (n.id || '')).replace(/\d+/g, '0').replace(/'[^']*'/g, "''"); seen[c] = (seen[c] || 0) + 1; return seen[c] <= 2 ? [i, c + ' ' + seen[c]] : null; }).filter(Boolean); }, t);
      for (const [i, c] of keys) {
        await p.evaluate((d, t) => __load(d).then(() => switchTab(t)), save, t); log.length = 0;
        const r = await p.evaluate(async i => { const n = [...document.querySelectorAll('#app-layout [onclick],#app-layout button,#app-layout [data-act]')].filter(n => n.offsetWidth && getComputedStyle(n).visibility !== 'hidden')[i]; if (!n) return { gone: true }; __seed && __seed(); n.click(); await new Promise(r => setTimeout(r, 120)); const w = __windows(); const d = collectData(); return { w, save: JSON.stringify(d).length, text: document.getElementById('app-layout').innerText.replace(/\s+/g, ' ') }; }, i).catch(e => ({ crash: String(e).slice(0, 200) }));
        o[t + ' | ' + c.slice(0, 160)] = { ...r, err: [...log] }; n++;
        if (has('--deep') && r.w && r.w.length) {
          const inner = await p.evaluate(() => { const seen = {}; return __inner().map((n, i) => { const c = (n.getAttribute('onclick') || n.className + '#' + (n.id || '')).replace(/\d+/g, '0').replace(/'[^']*'/g, "''"); seen[c] = (seen[c] || 0) + 1; return seen[c] <= 1 ? [i, c + ' ' + n.innerText.replace(/\s+/g, ' ').slice(0, 20)] : null; }).filter(Boolean); });
          for (const [j, c2] of inner) {
            if (deepSeen.has(c2)) continue; deepSeen.add(c2); if (dn++ % sn !== si) continue;
            await p.evaluate((d, t) => __load(d).then(() => switchTab(t)), save, t);
            await p.evaluate(async i => { const n = [...document.querySelectorAll('#app-layout [onclick],#app-layout button,#app-layout [data-act]')].filter(n => n.offsetWidth && getComputedStyle(n).visibility !== 'hidden')[i]; __seed && __seed(); n.click(); await new Promise(r => setTimeout(r, 120)); }, i).catch(() => {}); log.length = 0;
            const r2 = await p.evaluate(async j => { const n = __inner()[j]; if (!n) return { gone: true }; n.click(); await new Promise(r => setTimeout(r, 120)); return { w: __windows(), save: JSON.stringify(collectData()).length, text: document.getElementById('app-layout').innerText.replace(/\s+/g, ' ') }; }, j).catch(e => ({ crash: String(e).slice(0, 200) }));
            o[t + ' | ' + c.slice(0, 100) + ' > ' + c2.slice(0, 120)] = { ...r2, err: [...log] }; n++;
          }
        }
      }
    }
  }
  fs.writeFileSync(path.join(out, `${tag}${has('--crawl') ? '_crawl' : ''}${has('--deep') ? si : ''}_${id}.json`), JSON.stringify(o));
  const er = has('--crawl') ? Object.entries(o).filter(([, v]) => v.err.length || v.crash).map(([k, v]) => k + ' → ' + (v.crash || v.err[0])) : o.errors; if (er.length) console.log(id, er.length, '\n  ' + er.slice(0, 12).join('\n  '));
}
console.log(tag, ids.length, '명', n ? n + '번 누름' : ''); await Promise.race([b.close(), new Promise(r => setTimeout(r, 5000))]); process.exit(0);
