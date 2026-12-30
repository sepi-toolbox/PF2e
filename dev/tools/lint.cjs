// 코드 찌꺼기 검사. 코드를 지우거나 옮긴 뒤에는 꼭 돌린다(1분 안에 끝난다).
//   node tools/lint.cjs            문제를 보이고, 있으면 1로 끝난다
//   node tools/lint.cjs --css      죽은 CSS 선택자까지 지운 결과를 파일에 쓴다
// 보는 것: 문법, 정의 없는 이름, 같은 페이지에서 두 번 정의한 이름, 아무도 부르지 않는 최상위 이름,
//          단추가 부르는데 없는 함수, 찾는데 만드는 곳이 없는 id, 페이지가 부르는데 없는 파일, 밖에 내놓았는데 아무도 안 쓰는 이름, 죽은 CSS, 늘어난 !important
// 준비(처음 한 번): cd tools && npm install
// 한계: 이름을 조각내어 만드는 호출(window['render' + x])은 못 본다. 지금은 cs_ui.js 맨 위 목록 하나뿐이고 낱말로 적혀 있다.
const fs = require('fs'), path = require('path'); process.chdir(path.join(__dirname, '..'));
let acorn, scope, postcss, selParser;
try { acorn = require('acorn'); scope = require('eslint-scope'); postcss = require('postcss'); selParser = require('postcss-selector-parser'); }
catch (e) { console.error('먼저 cd tools && npm install 을 해 주세요. (' + e.message.split('\n')[0] + ')'); process.exit(2); }
const PAGES = ['index.html', 'GMSheet.html', 'Bestiary.html', 'Books.html', 'Rules.html', 'DataManager.html'];
const MODULES = new Set(['cs_dice3d.js']);           // <script type=module> 로 읽는 파일
const LAZY = { 'Rules.html': ['cs_locale.js', 'cs_monster.js'] };   // 페이지가 나중에 덧붙이는 파일
// 있을 수도 있고 없을 수도 있어 코드가 typeof 로 확인하고 쓰는 이름(다른 페이지에만 있는 것)
const OPTIONAL = new Set(['LANGUAGES', 'TRAIT_DB', '__dirname']);
const read = f => fs.readFileSync(f, 'utf8'), W = t => new Set(t.match(/[A-Za-z_$][\w$]*/g) || []);
const js = [...fs.readdirSync('.').filter(f => f.endsWith('.js')), ...fs.readdirSync('core').filter(f => f.endsWith('.js')).map(f => 'core/' + f)];
const problems = []; const say = (k, t) => problems.push([k, t]);
const parse = (id, code, mod) => { const comments = []; try { const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: mod ? 'module' : 'script', ranges: true, locations: true, allowReturnOutsideFunction: true, onComment: comments }); return { ast, comments }; } catch (e) { say('문법', id + ' ' + e.message); return null; } };
// 주석을 같은 길이의 빈칸으로
const blank = (code, comments) => { const b = code.split(''); for (const c of comments) for (let i = c.start; i < c.end; i++) if (b[i] !== '\n') b[i] = ' '; return b.join(''); };

const src = {}, scripts = {}; // 파일(또는 페이지#번호) → {code, clean, ast}, 페이지 → 파일 목록
const addSrc = (id, code, mod) => { if (src[id]) return; const p = parse(id, code, mod); if (p) src[id] = { code, clean: blank(code, p.comments), ast: p.ast, mod }; };
for (const f of js) addSrc(f, read(f), MODULES.has(f));
for (const p of PAGES) {
  const h = read(p); scripts[p] = [...(LAZY[p] || [])]; let i = 0;
  for (const m of h.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    const s = (m[1].match(/src="([^"]+)"/) || [])[1], mod = /type="module"/.test(m[1]);
    if (s) { if (/^https?:/.test(s)) continue; const f = s.replace(/\?.*$/, ''); if (!fs.existsSync(f)) say('없는 파일', p + ' → ' + f); else if (!mod) scripts[p].push(f); }
    else if (!/type="(application|importmap)/.test(m[1])) { const id = p + '#' + (++i); addSrc(id, '\n'.repeat(h.slice(0, m.index + m[0].indexOf(m[2])).split('\n').length - 1) + m[2], mod); if (!mod) scripts[p].push(id); }
  }
  for (const m of h.matchAll(/<link[^>]+href="([^"?]+\.css)/g)) if (!/^https?:/.test(m[1]) && !fs.existsSync(m[1])) say('없는 파일', p + ' → ' + m[1]);
}

// 1. 정의 없는 이름, 두 번 정의
const BROWSER = W(`window document console localStorage sessionStorage navigator location history fetch setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame requestIdleCallback alert confirm prompt
 URL URLSearchParams Blob File FileReader FormData Image Event CustomEvent MouseEvent KeyboardEvent PointerEvent MutationObserver IntersectionObserver ResizeObserver DOMParser Node Element HTMLElement HTMLInputElement HTMLSelectElement NodeFilter customElements Path2D indexedDB crypto performance screen getComputedStyle matchMedia structuredClone queueMicrotask
 TextEncoder TextDecoder AbortController btoa atob innerWidth innerHeight scrollTo open close event self top parent CSS getSelection Worker OffscreenCanvas createImageBitmap WebSocket Audio AudioContext caches Response Request Headers visualViewport devicePixelRatio
 module exports require process global arguments undefined NaN Infinity firebase XLSX`);
for (const k of Object.getOwnPropertyNames(globalThis)) BROWSER.add(k);
const tops = {}, through = {}, assigned = {};
for (const id in src) {
  const g = scope.analyze(src[id].ast, { ecmaVersion: 2022, sourceType: src[id].mod ? 'module' : 'script' }).globalScope;
  tops[id] = new Map(g.variables.filter(v => v.defs.length).map(v => [v.name, v])); through[id] = g.through;
  assigned[id] = new Set([...src[id].clean.matchAll(/\b(?:window|root|globalThis|self|G|W)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)].map(m => m[1]));
  for (const m of src[id].clean.matchAll(/Object\.assign\((?:window|root|globalThis),\s*\{([^}]*)\}/g)) for (const n of W(m[1])) assigned[id].add(n);
}
for (const p of PAGES) {
  const def = new Set(), where = {};
  for (const f of scripts[p]) { for (const [k, v] of tops[f] || []) { def.add(k); (where[k] = where[k] || []).push(...v.defs.map(d => f + ':' + d.name.loc.start.line)); } for (const k of assigned[f] || []) def.add(k); }
  const miss = {}; for (const f of scripts[p]) for (const r of through[f] || []) { const n = r.identifier.name; if (!def.has(n) && !BROWSER.has(n) && !OPTIONAL.has(n)) (miss[n] = miss[n] || new Set()).add(f + ':' + r.identifier.loc.start.line); }
  for (const n in miss) say('정의 없는 이름', `${p} ${n}  ${[...miss[n]].slice(0, 3).join(' ')}`);
  for (const n in where) if (where[n].length > 1) say('두 번 정의', `${p} ${n}  ${where[n].join(' ')}`);
}

// 2. 아무도 부르지 않는 최상위 이름: 페이지와 곧바로 실행되는 문장에서 시작해 이름을 따라간다
const pageText = PAGES.map(p => read(p).replace(/<!--[\s\S]*?-->/g, '')).join('\n');
{
  const D = Object.create(null), roots = [pageText];
  for (const f of js) {
    if (f === 'sw.js' || !src[f]) continue; const { clean, ast, mod } = src[f]; if (mod) { roots.push(clean); continue; }
    const put = (name, n) => (D[name] = D[name] || []).push({ at: f + ':' + n.loc.start.line, lines: n.loc.end.line - n.loc.start.line + 1, text: clean.slice(n.start, n.end) });
    for (const n of ast.body) {
      if (n.type === 'FunctionDeclaration') put(n.id.name, n);
      else if (n.type === 'VariableDeclaration') for (const d of n.declarations) { if (d.id.type !== 'Identifier') { roots.push(clean.slice(d.start, d.end)); continue; } put(d.id.name, d); if (d.init && /Call|New/.test(d.init.type)) roots.push(clean.slice(d.init.start, d.init.end)); }
      else roots.push(clean.slice(n.start, n.end));
    }
  }
  const live = new Set(), q = [], add = t => { for (const w of W(t)) if (D[w] && !live.has(w)) { live.add(w); q.push(w); } };
  roots.forEach(add); while (q.length) for (const d of D[q.pop()]) add(d.text);
  for (const k in D) if (!live.has(k)) for (const d of D[k]) say('아무도 안 부름', `${d.at} ${k} (${d.lines}줄)`);
}

// 3. 단추가 부르는데 없는 함수, 찾는데 만드는 곳이 없는 id
const all = pageText + '\n' + js.map(f => src[f] ? src[f].clean : '').join('\n');
{
  const def = new Set(BROWSER); for (const id in tops) { for (const k of tops[id].keys()) def.add(k); for (const k of assigned[id]) def.add(k); }
  const KW = new Set(['if', 'function', 'return', 'typeof', 'for', 'while', 'switch', 'catch']);
  for (const m of all.matchAll(/\bon(?:click|change|input|keydown|focus|blur)="([^"]*)"/g)) for (const c of m[1].replace(/\$\{[^}]*\}/g, '').matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) if (!def.has(c[1]) && !KW.has(c[1])) say('단추가 부르는데 없음', c[1] + '  ' + m[1].slice(0, 60));
  const made = [...all.matchAll(/\bid\s*[=:]\s*\\?["'`]([^"'`\\]+)/g)].map(m => m[1]).concat([...all.matchAll(/setAttribute\('id',\s*['"`]([^'"`]+)/g)].map(m => m[1]));
  const exact = new Set(made.filter(x => !x.includes('$'))), pats = made.filter(x => x.includes('$')).map(x => new RegExp('^' + x.split(/\$\{[^}]*\}?/).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+') + '$')).filter(r => r.source !== '^.+$');
  const seen = new Set();
  for (const f in src) for (const m of src[f].clean.matchAll(/getElementById\(['"]([\w-]+)['"]\)/g)) { const id = m[1]; if (exact.has(id) || seen.has(id) || pats.some(r => r.test(id))) continue; seen.add(id); const mentions = all.split(new RegExp(`['"\`]${id}['"\`]`)).length - 1, looks = all.split(new RegExp(`getElementById\\(['"]${id}['"]\\)`)).length - 1; if (mentions <= looks) say('만드는 곳 없는 id', `${id}  ${f}`); }
}

// 4. 밖에 내놓았는데(API = {…}, root.이름 = {…}) 그 파일 안에서도 밖에서도 아무도 안 쓰는 이름
{
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === 'node_modules' || e.name === '_old' ? [] : e.isDirectory() ? walk(d + '/' + e.name) : /\.(mjs|cjs|js|sh)$/.test(e.name) ? [d + '/' + e.name] : []);
  const users = all + walk('tools').map(read).join('\n') + read('_rendertest.html');
  for (const f of js) for (const m of (src[f] ? src[f].clean : '').matchAll(/(?:const API|root\.([A-Z]\w*)) = \{\s*([^{}=]*?)\s*\};/g)) for (const n of m[2].split(',').map(s => s.trim()).filter(s => /^[A-Za-z_$][\w$]*$/.test(s))) if (!new RegExp(`(?:\\.|['"])${n.replace(/\$/g, '\\$')}(?![\\w$])`).test(users) && (src[f].clean.match(new RegExp(`(?<![\\w$])${n.replace(/\$/g, '\\$')}(?![\\w$])`, 'g')) || []).length <= 2) say('내놓았는데 안 씀', `${f} ${n}`);
}

// 5. 죽은 CSS
{
  const text = PAGES.map(p => read(p).replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')).join('\n') + js.map(read).join('\n');
  const words = new Set(text.match(/[A-Za-z_][\w-]*/g)), head = [...new Set([...text.matchAll(/([A-Za-z][\w-]*-)(?:\$\{|['"`]\s*\+)/g)].map(m => m[1]))], tail = [...new Set([...text.matchAll(/\}([-_][\w-]+)/g)].map(m => m[1]))];
  const KEEP = /^r\d+$/;     // `r${레벨}`
  const dead = v => !KEEP.test(v) && !words.has(v) && !head.some(d => v.startsWith(d)) && !tail.some(d => v.endsWith(d));
  const bad = sel => { let b = null; selParser(r => r.walk(x => { if (x.type !== 'class' && x.type !== 'id') return; for (let q = x.parent; q; q = q.parent) if (q.type === 'pseudo') return; if (dead(x.value)) b = x.value; })).processSync(sel); return b; };
  const run = (css, name) => { const r = postcss.parse(css); let n = 0; r.walkRules(rule => { if (rule.parent.type === 'atrule' && /keyframes/.test(rule.parent.name)) return; const live = rule.selectors.filter(s => { const b = bad(s); if (b) { n++; say('죽은 CSS', `${name} ${b}`); } return !b; }); if (live.length === rule.selectors.length) return; if (live.length) rule.selectors = live; else rule.remove(); }); return n ? r.toString() : css; };
  for (const f of [...fs.readdirSync('.').filter(f => f.endsWith('.css')), ...PAGES]) { const t = read(f), o = f.endsWith('.css') ? run(t, f) : t.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (m, a, b, c) => a + run(b, f) + c); if (o !== t && process.argv.includes('--css')) fs.writeFileSync(f, o); }
}
// 6. 늘어난 !important: 파일마다 지금 수를 넘으면 안 된다. 줄였으면 여기 숫자도 내린다.
//    남은 것은 대부분 코드나 HTML이 요소에 직접 써넣는 모양(style="…", el.style.…)을 이기려는 것이다. 그 직접 써넣기를 CSS로 옮긴 다음에 지운다.
{
  const MAX = { 'desktop-gear.css': 11, 'desktop-pets.css': 2, 'desktop-sheet.css': 27, 'mobile-gear.css': 18, 'mobile-panels.css': 20, 'mobile-sheet.css': 22, 'pf-ui.css': 1, 'picker-tools.css': 5, 'player-layout.css': 21, 'sheet-components.css': 27, 'index.html': 35, 'Books.html': 1, 'Rules.html': 1 };
  for (const f of [...fs.readdirSync('.').filter(f => f.endsWith('.css')), ...PAGES]) { const n = (read(f).match(/!\s*important/g) || []).length; if (n > (MAX[f] || 0)) say('늘어난 !important', `${f} ${MAX[f] || 0} → ${n}`); }
}
let last = ''; for (const [k, t] of [...new Map(problems.map(p => [p.join('|'), p])).values()]) { if (k !== last) console.log('\n[' + k + ']'); last = k; console.log('  ' + t); }
console.log(problems.length ? '\n문제 ' + problems.length : '깨끗합니다: 파일 ' + js.length + '개, 페이지 ' + PAGES.length + '개'); process.exit(problems.length ? 1 : 0);
