// 용어 통일 도구 — dev 폴더에서:  node tools/terms/unify.mjs [--apply] [--only id,id] [--samples N] [--scope desc,name,derived,glossary,ui]
//   기본은 시험 실행: 규칙마다 바뀌는 문서 수·횟수와 실제 바뀐 문장 예시를 찍는다. --apply 일 때만 파일을 쓴다.
//   규칙은 rules.mjs. 영어 원문 조건(en/enNot)이 있는 규칙은 영어가 짝지어진 곳(store 설명·이름, 영어 칸이 있는 파생 데이터)에만 적용된다.
import fs from 'fs';
import path from 'path';
import { fixJosa } from './josa.mjs';
import { RULES, HEADERS, HEIGHTEN, NAME_FIX } from './rules.mjs';

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const ONLY = (args[args.indexOf('--only') + 1] || '').split(',').filter(x => args.includes('--only') && x);
const NS = args.includes('--samples') ? +args[args.indexOf('--samples') + 1] : 4;
const SCOPE = new Set((args.includes('--scope') ? args[args.indexOf('--scope') + 1] : 'desc,name,derived,glossary,ui,headers').split(','));
const CATS = ['feats', 'spells', 'equipment', 'actions', 'backgrounds', 'deities', 'heritages', 'ancestries', 'conditions', 'classes', 'effects'];
// 앱이 읽는 파생 데이터 (영어 칸이 있으면 그걸로 영어 조건을 본다)
const DERIVED = fs.readdirSync('data/derived').filter(f => f.endsWith('.json') && !/^(allowed_content|effects|class_features|store_gap|icon)/.test(f)).map(f => 'data/derived/' + f);
const UI = ['index.html', ...fs.readdirSync('.').filter(f => /^cs_.*\.js$/.test(f) || f === 'gear-shell.js' || f === 'class_features_db.js')];

const rules = RULES.filter(r => !ONLY.length || ONLY.includes(r.id)).map(r => ({
  ...r,
  re: new RegExp(r.from, 'g'),
  enRe: r.en ? new RegExp(r.en, r.enFlags == null ? 'i' : r.enFlags) : null,
  enNotRe: r.enNot ? new RegExp(r.enNot, r.enFlags == null ? 'i' : r.enFlags) : null,
  koNotRe: r.koNot ? new RegExp(r.koNot) : null,
  scope: new Set([...(r.scope || (r.en ? ['desc', 'name', 'derived'] : ['desc', 'name', 'derived', 'glossary', 'ui'])), ...(((r.scope || ['desc']).includes('desc')) ? ['trait'] : [])]),
  st: { docs: 0, hits: 0, samples: [] },
}));
const strip = s => String(s || '').replace(/<[^>]+>/g, ' ');

function applyRules(ko, en, where, label) {
  if (!ko || !/[가-힣]/.test(ko)) return ko;
  let s = ko;
  for (const r of rules) {
    if (!r.scope.has(where)) continue;
    if (r.enRe) { if (en == null || !r.enRe.test(strip(en))) continue; if (r.enNotRe && r.enNotRe.test(strip(en))) continue; }
    else if (r.enNotRe && en != null && r.enNotRe.test(strip(en))) continue;
    if (r.koNotRe && r.koNotRe.test(s)) continue;
    let n = 0; const before = s;
    s = s.replace(r.re, (...a) => { const m = a[0]; const g = a.slice(1, a.findIndex((x, i) => i > 0 && typeof x === 'number')); const out = typeof r.to === 'function' ? r.to(m, ...g) : r.to.replace(/\$(\d)/g, (_, k) => g[k - 1] == null ? '' : g[k - 1]); if (out === m && !r.force) return m; n++; return '\u0000' + out + '\u0001'; });
    if (!n) continue;
    // 바꾼 낱말 뒤의 조사를 맞춘다
    let jn = 0;
    s = s.replace(/\u0000([^\u0001]*)\u0001([^\u0000]{0,6})/g, (m, w, rest) => { const fx = r.josa === false ? rest : fixJosa(w, rest); if (fx !== rest) jn++; return w + fx; });
    s = s.replace(/[\u0000\u0001]/g, '');
    if (r.force) { if (s === before) continue; n = jn; }
    r.st.docs++; r.st.hits += n;
    if (r.st.samples.length < NS) {
      const i = firstDiff(before, s);
      r.st.samples.push(`${label}: …${strip(before.slice(Math.max(0, i - 35), i + 45)).replace(/\s+/g, ' ')}…  ⇒  …${strip(s.slice(Math.max(0, i - 35), i + 45)).replace(/\s+/g, ' ')}…`);
    }
  }
  return s;
}
function firstDiff(a, b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; }

// ── 머리말(<strong>X</strong>) : 영어 머리말과 순서대로 짝지어 정본으로. 짝이 안 맞으면 뜻이 하나뿐인 변형만 바꾼다
const hst = { docs: 0, hits: 0, samples: [], unk: {} };
const HEAD_RE = /(<p>\s*<strong>)([^<]{1,40})(<\/strong>)/g;
const enHeads = s => [...String(s || '').matchAll(HEAD_RE)].map(m => m[2].trim());
const H_BY_EN = new Map(), H_UNIQUE = new Map();
{ const owners = {}; for (const h of HEADERS) for (const v of [h.ko, ...h.from, ...(h.weak || [])]) (owners[v] = owners[v] || new Set()).add(h.ko);
  for (const h of HEADERS) { for (const e of h.en) H_BY_EN.set(e, h.ko); for (const v of h.from) if (owners[v].size === 1) H_UNIQUE.set(v, h.ko); } }
// 흔한 낱말(weak)은 영어 머리말과 짝이 맞을 때만 바뀐다 — H_BY_EN 경로로만
function heightenLabel(lbl, enLbl) {
  const m = HEIGHTEN.ko.exec(lbl); if (!m) return null;
  let tail = m[2].replace(/\s+/g, '');
  const em = enLbl && /^Heightened\s*\((\+\d+|\d+)(?:st|nd|rd|th)?\)/i.exec(enLbl);
  if (em) tail = em[1].startsWith('+') ? em[1] : em[1] + '랭크';
  else { const pm = /^\+?(\d+)/.exec(tail); if (!pm) return null; tail = /^\+/.test(tail) ? '+' + pm[1] : pm[1] + '랭크'; }
  return `고양 (${tail})`;
}
function fixHeaders(ko, en, label) {
  if (!ko || !SCOPE.has('headers')) return ko;
  const E = enHeads(en); let i = -1, n = 0; const before = ko;
  const aligned = E.length && E.length === enHeads(ko).length;
  const out = ko.replace(HEAD_RE, (m, a, lbl, c) => {
    i++; const t = lbl.trim(); const e = aligned ? E[i] : null;
    let want = null;
    if (/^Heightened|^고양|^강화|^상승|^상향|^고급화|^상위 판본/.test(t) || (e && /^Heightened/i.test(e))) want = heightenLabel(t, e);
    if (!want && e) { const k = e.replace(/[:：]\s*$/, ''); if (H_BY_EN.has(k)) want = H_BY_EN.get(k); }
    if (!want) { const k = t.replace(/[:：]\s*$/, ''); if (H_UNIQUE.has(k)) want = H_UNIQUE.get(k); }
    if (!want || want === t) return m;
    n++; return a + want + c;
  });
  if (n) { hst.docs++; hst.hits += n; if (hst.samples.length < NS * 3) { const j = firstDiff(before, out); hst.samples.push(`${label}: ${strip(before.slice(j - 5, j + 25))} ⇒ ${strip(out.slice(j - 5, j + 25))}`); } }
  return out;
}

// ── store
const changedFiles = []; const nameFixed = [];
function fmtOf(text, j) { for (const [k, f] of [['min', x => JSON.stringify(x)], ['i1n', x => JSON.stringify(x, null, 1) + '\n'], ['i2n', x => JSON.stringify(x, null, 2) + '\n'], ['i1', x => JSON.stringify(x, null, 1)], ['i2', x => JSON.stringify(x, null, 2)], ['minn', x => JSON.stringify(x) + '\n']]) if (f(j) === text) return f; return null; }
function writeJSON(file, text, j) { const f = fmtOf(text, JSON.parse(text)); if (!f) throw new Error('형식을 알 수 없음: ' + file); const out = f(j); if (out !== text) { changedFiles.push(file); if (APPLY) fs.writeFileSync(file, out); } }

for (const c of CATS) {
  const file = `data/store/${c}.json`; const text = fs.readFileSync(file, 'utf8'); const arr = JSON.parse(text);
  for (const d of (Array.isArray(arr) ? arr : Object.values(arr))) {
    const slug = (d.system && d.system.slug) || d.name;
    const enDesc = d._desc_en || (d.system && d.system.description && d.system.description.value) || '';
    const enName = d.name_en || d.name || '';
    if (SCOPE.has('name') && d.name_ko) d.name_ko = applyRules(d.name_ko, enName, 'name', `${c}/${slug} 이름`);
    const nf = NAME_FIX[`${c}/${slug}`]; if (nf && d.name_ko !== nf) { nameFixed.push(`${c}/${slug}: ${d.name_ko} → ${nf}`); d.name_ko = nf; }
    if (d._desc_ko) {
      let k = d._desc_ko;
      if (SCOPE.has('desc')) k = applyRules(k, enDesc + ' ' + enName, 'desc', `${c}/${slug}`);
      k = fixHeaders(k, enDesc, `${c}/${slug}`);
      d._desc_ko = k;
    }
  }
  writeJSON(file, text, arr);
}
// ── 용어집 (traits 등: 영어 칸 없음 → 영어 조건 없는 규칙만)
if (SCOPE.has('glossary')) {
  const file = 'data/store/_glossary.json'; const text = fs.readFileSync(file, 'utf8'); const g = JSON.parse(text);
  for (const sec in g) for (const k in g[sec]) if (typeof g[sec][k] === 'string') g[sec][k] = applyRules(g[sec][k], k.replace(/-/g, ' '), 'glossary', `용어집 ${sec}.${k}`);
  writeJSON(file, text, g);
}
// ── 파생 데이터: 같은 객체 안에 영어 칸(x_en / en / name_en / desc_en)이 있으면 그걸로 영어 조건을 본다
if (SCOPE.has('derived')) {
  for (const file of DERIVED) {
    const text = fs.readFileSync(file, 'utf8'); let j; try { j = JSON.parse(text); } catch (e) { continue; }
    const walk = (o, p) => {
      if (Array.isArray(o)) { o.forEach((x, i) => { if (typeof x === 'string') o[i] = applyRules(x, null, 'derived', `${path.basename(file)} ${p}[${i}]`); else walk(x, p + '[' + i + ']'); }); return; }
      if (!o || typeof o !== 'object') return;
      for (const k of Object.keys(o)) {
        const v = o[k];
        if (typeof v === 'string') {
          if (/(^|_)en$|^slug$|^id$|^img$|^uuid$|^src$|_slug$|^key$/.test(k)) continue;
          const base = k.replace(/(_ko|ko)$/, '');
          const en = o[base + '_en'] ?? o[k.replace(/ko$/, 'en')] ?? (k === 'ko' ? o.en : undefined) ?? (k === 'name_ko' ? o.name_en : undefined) ?? (k === 'desc' || k === 'desc_ko' ? (o.desc_en ?? o._desc_en) : undefined);
          o[k] = applyRules(v, en == null ? null : String(en), 'derived', `${path.basename(file)} ${p}.${k}`);
        } else walk(v, p + '.' + k);
      }
    };
    walk(j, '');
    writeJSON(file, text, j);
  }
}
// ── 특성 설명표 (cs_data.js TRAIT_DB): Foundry 시스템 en.json의 TraitDescription*과 짝지어 영어 조건을 본다
if (SCOPE.has('desc')) {
  const EN_LANG = process.env.HOME + '/Library/Application Support/FoundryVTT/Data/systems/pf2e/lang/en.json';
  if (fs.existsSync(EN_LANG)) {
    const P = JSON.parse(fs.readFileSync(EN_LANG, 'utf8')).PF2E;
    const file = 'cs_data.js'; const text = fs.readFileSync(file, 'utf8');
    const i = text.indexOf('[', text.indexOf('const TRAIT_DB')); const j = text.indexOf('\n];', i) + 2;
    const src = text.slice(i, j); const arr = JSON.parse(src);
    if (JSON.stringify(arr, null, 2) !== src) throw new Error('TRAIT_DB 형식이 JSON.stringify(…, 2)와 다름');
    const pascal = id => String(id).replace(/-\d+$|-d\d+$/, '').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
    for (const t of arr) {
      if (!t.desc) continue;
      const en = P['TraitDescription' + pascal(t.id)] || P['TraitDescription' + pascal(t.name_en || '')] || null;
      t.desc = applyRules(t.desc, en == null ? null : en + ' ' + (t.name_en || ''), 'trait', 'TRAIT_DB/' + t.id);
    }
    const out = text.slice(0, i) + JSON.stringify(arr, null, 2) + text.slice(j);
    if (out !== text) { changedFiles.push(file + ' (TRAIT_DB)'); if (APPLY) fs.writeFileSync(file, out); }
  }
}
// ── 화면 문구 (영어 조건 없는 규칙만, 한글이 든 부분만 바뀐다)
if (SCOPE.has('ui')) {
  for (const file of UI) {
    const text = fs.readFileSync(file, 'utf8');
    // 한글 문자열을 비교·매핑하는 코드 줄(옛 표기 읽기 등)은 건드리지 않는다
    const KEEP = /[=!]==\s*'[^']*[가-힣]|'[^']*[가-힣][^']*'\s*:\s*'[a-z][a-z-]*'|용어:유지/;
    const out = text.split('\n').map((line, i) => /[가-힣]/.test(line) && !KEEP.test(line) ? applyRules(line, null, 'ui', `${file}:${i + 1}`) : line).join('\n');
    if (out !== text) { changedFiles.push(file); if (APPLY) fs.writeFileSync(file, out); }
  }
}

for (const r of rules) {
  if (!r.st.hits) continue;
  console.log(`■ ${r.id}  → 「${r.ko || ''}」  문서 ${r.st.docs} · ${r.st.hits}곳`);
  for (const s of r.st.samples) console.log('    ' + s.slice(0, 260));
}
if (nameFixed.length) console.log('■ 이름 바로잡기 ' + nameFixed.length + '\n    ' + nameFixed.join('\n    '));
console.log(`■ 머리말  문서 ${hst.docs} · ${hst.hits}곳`); for (const s of hst.samples) console.log('    ' + s.slice(0, 200));
const zero = rules.filter(r => !r.st.hits).map(r => r.id); if (zero.length) console.log('(바뀐 곳 없음: ' + zero.join(', ') + ')');
console.log((APPLY ? '썼음: ' : '바뀔 파일: ') + [...new Set(changedFiles)].join(', '));
