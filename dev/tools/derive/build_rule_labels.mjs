#!/usr/bin/env node
/* build_rule_labels.mjs — 규칙이 쓰는 표시 문구(선택지 이름·질문·켜고 끄는 효과 이름·수정치 이름)의 사전.
 *   원본 규칙(data/store 의 system.rules)은 문구를 "PF2E.SpecificRule.…" 같은 키로만 들고 있다.
 *   그 키 → { ko, en } 을 data/derived/rule_labels.json 에 모은다. 계산 코어와 화면이 이 표로 이름을 보여 준다.
 * 소스: PF2e 시스템의 lang/en.json·re-en.json (영문), PF2e-KR 모듈의 lang/ko.json·re-ko.json (한글)
 * 실행: cd dev && node tools/derive/build_rule_labels.mjs <pf2e 시스템 lang 폴더> <PF2e-KR lang 폴더>
 *   손으로 고친 값(rule_labels.json 의 "fixed": true)은 다시 만들어도 유지한다.
 */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const DEV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [EN_DIR, KO_DIR] = process.argv.slice(2);
if (!EN_DIR || !KO_DIR) { console.error('사용: node tools/derive/build_rule_labels.mjs <pf2e lang 폴더> <PF2e-KR lang 폴더>'); process.exit(1); }
const flat = (files, dir) => { const d = {}; for (const f of files) { let o; try { o = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { continue; } (function walk(x, p) { for (const k in x) { const v = x[k], key = p ? p + '.' + k : k; if (typeof v === 'string') d[key] = v; else if (v && typeof v === 'object') walk(v, key); } })(o, ''); } return d; };
const EN = flat(['en.json', 're-en.json', 'action-en.json'], EN_DIR), KO = flat(['ko.json', 're-ko.json', 'action-ko.json', 'edition-ko.json'], KO_DIR);

// 규칙 안에서 문구 키가 올 수 있는 자리를 전부 훑는다
const keys = new Set();
const scan = v => { if (typeof v === 'string') { if (/^PF2E\.[A-Za-z0-9_.-]+$/.test(v)) keys.add(v); } else if (Array.isArray(v)) v.forEach(scan); else if (v && typeof v === 'object') for (const k in v) scan(v[k]); };
// 보유 규칙서 6권의 항목(과 그 항목이 가리키는 항목)만 본다 — 앱이 실제로 쓰는 범위
const { createRequire } = await import('module'); const require = createRequire(import.meta.url);
const PF = require(path.join(DEV, 'cs_pf2e.js'));
for (const cat of ['feats', 'heritages', 'ancestries', 'backgrounds', 'classes', 'equipment', 'deities', 'conditions', 'effects', 'spells', 'actions']) for (const d of PF.all(cat)) if (d && d.system && d.system.rules) scan(d.system.rules);
// 재주·유산·혈통·배경·클래스는 6권 밖으로 분류됐어도 다른 항목이 가리켜 쓰는 것이 있다(공용 클래스 특성 등) → 원본 전체를 본다
for (const cat of ['feats', 'heritages', 'ancestries', 'backgrounds', 'classes']) { const j = JSON.parse(fs.readFileSync(path.join(DEV, 'data/store', cat + '.json'), 'utf8')); const rows = Array.isArray(j) ? j : (j.rows || j.docs || Object.values(j)); for (const d of rows) if (d && d.system && d.system.rules) scan(d.system.rules); }
// 설정 이름으로 주어지는 목록(무기 군 등)의 문구도 넣는다
for (const k in EN) if (/^PF2E\.(WeaponGroup[A-Z]|Skill\.[A-Za-z]+$|Saves[A-Z][a-z]+$|Ability[A-Z][a-z]+$|Terrain\.|Item\.Deity\.Domain\.[A-Za-z]+\.Label$|Weapon\.Base\.)/.test(k)) keys.add(k);

// PF2e-KR 의 용어를 앱 용어로 (짧은 문구에만 쓰는 최소한의 치환)
const CANON = [[/피트/g, '재주'], [/비전학/g, '주문학'], [/체크/g, '판정'], [/(\d+)단계 /g, '$1레벨 '], [/세이빙 스로우|내성 굴림/g, '내성'], [/힘(?= |$)/g, '근력'], [/손재주|손기술/g, '도둑질'], [/오프[- ]?가드/g, '무방비'], [/스킬/g, '기술'], [/트랩 파인더/g, '함정 탐지'], [/트랩/g, '함정'], [/마법사 주문형(?!상)/g, '위자드 주문형상'], [/주문형 재주/g, '주문형상 재주'], [/생명체/g, '크리처'], [/로어/g, '지식'], [/조상(?= 재주| 주문|의 )/g, '혈통'], [/포커스/g, '집중'], [/무기 그룹/g, '무기 군']];
const canon = t => { let r = String(t); for (const [a, b] of CANON) r = r.replace(a, b); return r; };
const out = path.join(DEV, 'data/derived/rule_labels.json');
let prev = {}; try { prev = JSON.parse(fs.readFileSync(out, 'utf8')).labels || {}; } catch (e) {}
const G = JSON.parse(fs.readFileSync(path.join(DEV, 'data/creatures/_glossary.ko.json'), 'utf8'));
const APP = {};   // 앱 용어집이 있는 것은 그 표기를 쓴다
for (const k in (G.skill || {})) APP['PF2E.Skill.' + k[0].toUpperCase() + k.slice(1)] = G.skill[k];
for (const k in (G.save || {})) APP['PF2E.Saves' + k[0].toUpperCase() + k.slice(1)] = G.save[k];
for (const k in (G.ability || {})) APP['PF2E.Ability' + k[0].toUpperCase() + k.slice(1)] = G.ability[k];
const labels = {}; let ko = 0, en = 0, none = 0;
for (const k of [...keys].sort()) {
  if (prev[k] && prev[k].fixed) { labels[k] = prev[k]; ko++; continue; }
  const e = EN[k], o = APP[k] != null ? APP[k] : KO[k];
  if (e == null && o == null) { none++; continue; }
  labels[k] = { ko: o != null ? canon(o) : null, en: e != null ? e : null }; if (o != null) ko++; else en++;
}
fs.writeFileSync(out, JSON.stringify({ note: '규칙 표시 문구. ko 가 없으면 화면은 en 을 쓴다. 손으로 고친 줄에는 "fixed": true', labels }, null, 0) + '\n');
console.log(`✔ rule_labels.json — ${Object.keys(labels).length}개 (한글 ${ko}, 영문만 ${en}, 원문 없음 ${none})`);
