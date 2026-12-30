// 저장본의 글이 화면에서 태그나 코드로 실행되지 않는지 본다. node tools/save_text_test.mjs
// 세션에서 GM은 플레이어의 저장본을 열고, 플레이어는 남의 굴림을 받는다. 그 글에 태그나 따옴표가 들어 있어도
// 화면이 그것을 태그, 속성, 단추의 코드로 받아들이면 안 된다.
import { launch, PORT, HERE } from './oracle/lib.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const actor = JSON.parse(fs.readFileSync(path.join(HERE, 'actors', 'T-gear.json')));
const w = n => new Promise(r => setTimeout(r, n));
const MODES = {
  html: i => '<img src=x onerror="__x(' + i + ')">',
  dq: i => '" onmouseover="__x(' + i + ')" data-z="',
  sq: i => "' onmouseover='__x(" + i + ")' data-z='",
  js: i => "');__x(" + i + ");//",
};
const b = await launch();
try {
  for (const [width, modes] of [[1360, ['html', 'dq', 'sq', 'js']], [390, ['html', 'dq']]]) {
    const p = await b.newPage(), fired = new Set();
    p.on('dialog', d => d.accept());
    await p.exposeFunction('__report', i => { fired.add(i); });
    await p.setViewport({ width, height: 800, isMobile: width < 900, hasTouch: width < 900 });
    await p.goto('http://localhost:' + PORT + '/index.html', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => selectMode('player'));
    await p.waitForFunction(() => catalogsReady() && _loadComplete, { timeout: 120000 });
    await p.evaluate(a => { window.__x = i => window.__report(i); PFImport.apply(a); }, actor); await w(1500);
    const base = await p.evaluate(() => JSON.parse(JSON.stringify(collectData())));
    // 정상 저장본은 거르는 함수가 한 글자도 바꾸지 않는다
    assert.equal(await p.evaluate(s => { const a = JSON.stringify(s), c = JSON.parse(a); _cleanSaveText(c); return a === JSON.stringify(c); }, base), true, '정상 저장본이 바뀜');
    for (const mode of modes) {
      const save = structuredClone(base), paths = [], tag = () => MODES[mode](paths.length - 1);
      const skip = /^(id|slug|_type|catSlug|_holdMode|rarity|selected\w+|vision|tradition|type|_featId|_grantedBy|key|attr|kind|how|flag|uuid|img|icon|src|_id|ref|slot|mode|hands|cat)$/;
      const want = (v, k) => v && !skip.test(k) && !/^-?[\d.]+$/.test(v) && !/^[a-z0-9_-]+$/.test(v) && !/^data:|^https?:/.test(v) && v.length < 400;
      (function walk(o, at, key) {
        if (Array.isArray(o)) o.forEach((v, i) => { if (typeof v === 'string') { if (want(v, key)) { paths.push(at + '[]'); o[i] = v + tag(); } } else walk(v, at + '[]', key); });
        else if (o && typeof o === 'object') for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string') { if (want(v, k)) { paths.push(at + '.' + k); o[k] = v + tag(); } } else walk(v, at + '.' + k, k); }
      })(save, '', '');
      const add = (name, fn) => { paths.push(name); fn(tag()); };
      add('동료', g => { (save.pets = save.pets || []).push({ name: '동료' + g, kind: 'custom', notes: '메모' + g }); });
      add('수납함', g => { (save.containers = save.containers || []).push({ name: '자루' + g, items: [{ name: '물건' + g, qty: 1, bulk: 0 }] }); });
      add('제조법', g => { (save.formulas = save.formulas || []).push({ name: '제조법' + g, level: 1 }); });
      add('언어', g => { (save.languages = save.languages || []).push('말' + g); });
      add('지식', g => { (save.customLores = save.customLores || []).push({ name: '지식' + g, prof: 2 }); });
      add('직접 만든 장비', g => { save.equip.push({ name: '직접 만든 물건' + g, qty: 1, bulk: 0, _custom: true, desc: '설명' + g, price: '5gp' + g }); });
      add('직접 만든 무기', g => { save.weapons.push({ id: 'w-x', name: '직접 만든 무기' + g, dmg: '1d6 S' + g, traits: '특성' + g, category: '단순' + g }); });
      add('이름', g => { save.fields.name = (save.fields.name || '') + g; });
      add('메모', g => { save.fields.notes = '메모' + g; });
      fired.clear();
      await p.evaluate(s => { _resetSheetForSwitch(); loadData(s); recalcAll(); }, save); await w(500);
      const leak = await p.evaluate(async () => {
        const wait = n => new Promise(r => setTimeout(r, n)), out = { attr: [], js: [], broken: 0 };
        const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
        const scan = () => {
          for (const e of document.querySelectorAll('[onmouseover]')) { const m = /__x\((\d+)\)/.exec(e.getAttribute('onmouseover')); if (m) out.attr.push(+m[1]); }
          for (const e of document.querySelectorAll('[onclick],[onchange],[oninput]')) for (const an of ['onclick', 'onchange', 'oninput']) {
            const src = e.getAttribute(an); if (!src || src.indexOf('__x') < 0 || e.__seen) continue; e.__seen = 1;
            const scope = new Proxy({}, { has: () => true, get: (t, k) => k === Symbol.unscopables ? undefined : k === '__x' ? (i => { out.js.push(i); }) : stub });
            try { new Function('scope', 'with(scope){' + src + '\n}').call(stub, scope); } catch (x) { if (x instanceof SyntaxError) out.broken++; }
          }
        };
        for (const tab of ['growth', 'about', 'defense', 'weapons', 'equip', 'skills', 'spells', 'pets', 'feats', 'actions']) {
          switchTab(tab); await wait(120);
          for (const e of [...document.querySelectorAll('#panel-' + tab + ' [onclick*="showInfo"], #panel-' + tab + ' .feat-entry, #panel-' + tab + ' .equip-card-main')].slice(0, 25)) {
            try { e.click(); } catch (x) { if (x instanceof SyntaxError) out.broken++; } await wait(25);
            if (!document.getElementById('modal-overlay').classList.contains('hidden')) closeModal();
          }
          scan();
        }
        return out;
      });
      await w(400);
      const name = i => paths[i] || String(i);
      const got = [...new Set([...fired, ...leak.attr, ...leak.js].map(name))];
      assert.deepEqual(got, [], width + ' ' + mode + ': 화면이 받아들인 칸 ' + got.join(', '));
      assert.equal(leak.broken, 0, width + ' ' + mode + ': 이름 때문에 깨진 단추 코드 ' + leak.broken + '곳');
    }
    // 남이 보낸 굴림
    fired.clear();
    const bad = MODES.html(0);
    await p.evaluate(x => { DiceRoller.showRemoteToast({ characterName: x, label: x, detail: x, total: x, modifier: x, dice: [{ sides: x, value: '">' + x }] }); }, bad); await w(400);
    assert.equal(fired.size, 0, width + ': 굴림 공유가 태그를 받아들임');
    assert.equal(await p.evaluate(() => document.querySelectorAll('.dice-toast img').length), 0);
    await p.close();
  }
  console.log('통과: 저장본과 굴림 공유의 글이 태그나 코드로 실행되지 않음');
} finally { await Promise.race([b.close(), w(4000)]); }
process.exit(0);
