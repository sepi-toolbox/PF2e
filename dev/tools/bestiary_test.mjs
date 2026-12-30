// 몬스터 도감 시험: 기본 목록, 모험책 켜기·끄기, 책·종류 고르기, 종류별 화면, 정예·약화, 주소로 바로 열기. node tools/bestiary_test.mjs [그림 폴더]
import { launch, PORT } from './oracle/lib.mjs';
const SH = process.argv[2], b = await launch(), p = await b.newPage(), err = []; let ok = 0, bad = 0;
const T = (n, c, x) => { c ? ok++ : (bad++, console.log('틀린 항목', n, x ?? '')); };
p.on('pageerror', e => err.push(String(e.message).slice(0, 200)));
const url = 'http://localhost:' + PORT + '/Bestiary.html', sleep = ms => new Promise(r => setTimeout(r, ms));
await p.setViewport({ width: 1200, height: 1000 });
const ready = () => p.waitForFunction(() => document.getElementById('bx-loading').style.display === 'none', { timeout: 60000 });
const shot = async n => { if (SH) { await sleep(500); await p.screenshot({ path: SH + '/' + n + '.png' }); } };
const open = id => p.evaluate(async i => { await select(i); const s = document.getElementById('bx-sb'); return s.innerText; }, id);
await p.goto(url); await ready();
const n0 = await p.evaluate(() => ({ n: VM.length, more: _more, pack: document.getElementById('bx-book').hidden, rows: document.querySelectorAll('.bx-item').length, c: document.getElementById('bx-count').textContent }));
T('처음에는 모험책이 꺼져 있다', !n0.more && n0.pack && n0.n > 1700, JSON.stringify(n0));
let t = await open('yamaraj'); await shot('1_야마라지');
T('언어가 나온다', /언어 크토니안어/.test(t), t.slice(0, 400)); T('본문 제목에 영어 이름이 없다', await p.evaluate(() => !document.querySelector('#bx-sb .mon-en') && !/[A-Za-z]/.test(document.querySelector('#bx-sb .mon-name').textContent))); T('고양한 주문 랭크', /10랭크/.test(t)); T('모든 내성 비고', /내성 비고/.test(t)); T('감각 거리', /생명 감지 240피트/.test(t));
const base = await p.evaluate(() => +document.querySelector('.mon-ac .mon-stat-val').textContent);
const el = await p.evaluate(async () => { [...document.querySelectorAll('.bx-adj .bx-chip')][1].click(); await new Promise(r => setTimeout(r, 50)); return [document.querySelector('.mon-ac .mon-stat-val').textContent, document.querySelector('.mon-hp .mon-stat-val').textContent, document.querySelector('.mon-lv b').textContent, document.querySelector('.mon-traits').innerText]; });
T('정예: AC+2 HP+30 레벨+1', +el[0] === base + 2 && el[1] === '405' && el[2] === '21' && /정예/.test(el[3]), el.join('|'));
await p.click('#bx-more-btn'); await p.waitForFunction(() => !document.getElementById('bx-book').hidden);
// 책은 칩을 눌러 뜨는 창에서 고른다(드롭다운을 쓰지 않는다). 고르면 창이 닫히고 칩에 책 이름이 적힌다
const pick = async id => { await p.click('#bx-book-chip'); await p.waitForSelector('#bx-book-pick .pf-row'); await p.click('#bx-book-pick .pf-row[data-id="' + id + '"]'); await sleep(100); };
await p.click('#bx-book-chip'); await p.waitForSelector('#bx-book-pick .pf-row');
const n1 = await p.evaluate(() => ({ n: VM.length, opt: document.querySelectorAll('#bx-book-pick .pf-row').length, groups: [...document.querySelectorAll('#bx-book-pick .bx-book-group')].map(x => x.textContent).join(','), rows: document.querySelectorAll('.bx-item').length, sel: document.querySelectorAll('#bx-controls select').length })); T('모험책 목록', n1.n > 8000 && n1.opt >= 60 && n1.rows >= 300 && /규칙서/.test(n1.groups) && n1.sel === 0, JSON.stringify(n1));
await p.type('#bx-book-pick input', '킹메이커'); const found = await p.$$eval('#bx-book-pick .pf-row b', l => l.map(x => x.textContent)); T('책 이름으로 찾기', found.length >= 1 && found.every(x => /킹메이커/.test(x)), found.join(','));
await p.keyboard.press('Escape'); T('Esc로 창이 닫힌다', await p.evaluate(() => !document.getElementById('bx-book-pick')));
await pick('kingmaker-bestiary');
const km = await p.evaluate(() => ({ n: filtered().length, open: !!document.getElementById('bx-book-pick'), chip: document.getElementById('bx-book-chip').innerText, on: document.getElementById('bx-book-chip').classList.contains('on') })); T('책 고르기', km.n === 254 && !km.open && /킹메이커/.test(km.chip) && km.on, JSON.stringify(km));
const names = await p.evaluate(() => ({ list: [...document.querySelectorAll('.bx-item .bx-nm')].slice(0, 30).map(x => x.innerText).join('|'), src: document.querySelector('.bx-item .src').textContent })); T('목록에 영어 이름 줄이 없고 책 이름만 있다', !/[A-Za-z]{4,}/.test(names.list) && /킹메이커/.test(names.src), names.list.slice(0, 200));
const by = await p.evaluate(() => Object.fromEntries(['npc', 'hazard', 'army', 'character'].map(k => [k, filtered().find(v => v.kind === k).id])));
for (const [k, w] of [['npc', /이동/], ['hazard', /무력화|재설정|은신/], ['army', /사기|정찰/], ['character', /클래스/]]) { t = await open(by[k]); T('킹메이커 ' + k, w.test(t) && !/undefined|NaN/.test(t), t.slice(0, 200)); await shot('2_' + k); }
await pick('vehicles'); const vh = await p.evaluate(() => filtered()[3].id); t = await open(vh); T('탈것', /조종 판정/.test(t) && /충돌/.test(t), t.slice(0, 300)); await shot('3_탈것');
await pick(''); T('책 전체로 돌아간다', await p.evaluate(() => _pack === '' && document.getElementById('bx-book-chip').innerText.includes('책 전체') && !document.getElementById('bx-book-chip').classList.contains('on')));
await p.evaluate(() => { document.getElementById('bx-search').value = '벨코라'; onSearch('벨코라'); }); T('이름 찾기', await p.evaluate(() => filtered().some(v => v.more)));
await p.click('#bx-more-btn'); T('끄면 숨는다', await p.evaluate(() => !filtered().some(v => v.more)));
await p.goto(url + '#' + by.npc); await p.reload(); await ready(); await sleep(1500);
T('주소로 바로 열기', await p.evaluate(i => _selId === i && !!document.querySelector('.mon'), by.npc));
await p.setViewport({ width: 390, height: 800 }); await sleep(300); const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); T('휴대전화 폭', ov <= 1, ov); await shot('4_휴대전화');
// 영어 화면에서는 영어 이름을 적는다. 영어 이름으로 찾기는 한글 화면에서도 된다
await p.setViewport({ width: 1200, height: 1000 }); await p.evaluate(() => { onSearch('goblin warrior'); }); T('영어 이름으로 찾기', await p.evaluate(() => filtered().length > 0 && /고블린/.test(document.querySelector('.bx-item .ko').textContent)));
await p.click('#bx-lang'); await sleep(200); T('영어 화면의 이름', await p.evaluate(() => /Goblin/.test(document.querySelector('.bx-item .ko').textContent))); await p.click('#bx-lang');
T('오류 없음', !err.length, err.join(' / ')); console.log('맞음 ' + ok + ' 틀림 ' + bad); await b.close(); process.exit(bad ? 1 : 0);
