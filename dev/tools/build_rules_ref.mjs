// 「규칙 찾기」(Rules.html)가 쓰는 검색용 자료를 만든다: data/derived/rules_ref.json
//   이미 사이트에 있는 자료(보유 룰북 6권 범위)를 가볍게 옮긴 것.
//   영어 원문은 data/derived/rules_ref_en.json 에 따로 둔다({"분류.id": 본문}) — 영어 본문 검색과 「영어 원문」 보기용. 룰북 본문은 여기에 넣지 않는다(공개 저장소).
// 사용(dev 폴더에서): node tools/build_rules_ref.mjs   — 저장소 자료(data/store·도감)를 고쳤으면 다시 돌린다
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const DEV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..') + '/'; process.chdir(DEV);
const req = createRequire(DEV), J = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const mod = (f, g) => { const m = req(DEV + f); return m[g] || m; };
global.PF2eData = mod('cs_pf2e.js', 'PF2eData');
await PF2eData.loadLocalize(); await PF2eData.loadGlossary();
const old = J('data/derived/old_names.json');
const clean = h => String(h || '').replace(/<(\/?)(\w+)([^>]*)>/g, (m, c, t, at) => {
  t = t.toLowerCase(); if (!/^(p|ul|ol|li|strong|em|b|i|h[1-6]|hr|br|table|thead|tbody|tr|th|td|span)$/.test(t)) return '';
  if (c) return '</' + t + '>';
  const ref = /data-ref="([^"]+)"/.exec(at), rule = /data-rule="([^"]+)"/.exec(at), g = /class="action-glyph"/.test(at), sp = /(?:col|row)span="\d+"/g;
  return '<' + t + (ref ? ' data-ref="' + ref[1] + '"' : rule ? ' data-ref="rules.' + rule[1] + '"' : g ? ' class="glyph"' : '') + (at.match(sp) || []).map(x => ' ' + x).join('') + '>';
}).replace(/\s*\n\s*/g, '\n').trim();
// Foundry 표기를 읽을 수 있는 영어로
const enText = h => clean(String(h || '')
  .replace(/@(?:UUID|Compendium|Embed)\[([^\]]*)\](?:\{([^}]*)\})?/g, (m, u, t) => t || (/[A-Za-z]{17,}|[ ']/.test(u.split('.').pop()) ? u.split('.').pop() : ''))
  .replace(/@Check\[([^\]]*)\](?:\{([^}]*)\})?/g, (m, a, t) => { if (t) return t; const p = a.split('|'), dc = (p.find(x => /^dc:\d/.test(x)) || '').slice(3), k = p[0].replace(/^type:/, '');
    return (dc ? 'DC ' + dc + ' ' : '') + (p.includes('basic') || p.includes('basic:true') ? 'basic ' : '') + (k === 'flat' ? 'flat check' : k.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()) + (/^(fortitude|reflex|will)$/.test(k) ? ' save' : '')); })
  .replace(/@Damage\[((?:[^\[\]]|\[[^\]]*\])*)\](?:\{([^}]*)\})?/g, (m, a, t) => t || a.split('|')[0].replace(/\[([^\]]*)\]/g, (x, y) => ' ' + y.replace(/,/g, ' ')).replace(/[()]/g, ''))
  .replace(/@Template\[([^\]]*)\](?:\{([^}]*)\})?/g, (m, a, t) => { if (t) return t; const k = a.split('|'); return (((k.find(x => /^distance:/.test(x)) || '').slice(9)) + '-foot ' + k[0].replace('type:', '')).trim(); })
  .replace(/\[\[\/.*?\]\]+(?:\{([^}]*)\})?/g, (m, t) => t || (m.match(/\d*d\d+(?:[+-]\d+)?/) || [''])[0])
  .replace(/@Localize\[[^\]]*\]/g, '').replace(/ data-(?:ref|rule)="[^"]*"/g, ''));
const EN = {};
const out = [], seen = new Set();
const line = o => Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== '0').map(([k, v]) => [k, String(v)]);
function add(c, id, ko, en, desc, x = {}) {
  if (!id || !ko || seen.has(c + '.' + id)) return; seen.add(c + '.' + id);
  const r = { c, id, k: ko, e: en || '', d: clean(desc) };
  if (x.l !== undefined && x.l !== null && x.l !== '') r.l = +x.l;
  if (x.t && x.t.length) r.t = x.t; if (x.m && x.m.length) r.m = x.m; if (x.s) r.s = x.s;
  const o = old[String(en || '').toLowerCase()]; if (o) r.a = o.split(' | ');
  const src = ['conditions', 'actions', 'spells', 'feats', 'equipment'].includes(c) && PF2eData.get(c, id), eh = src && enText(src._desc_en); if (eh) EN[c + '.' + id] = eh;
  out.push(r);
}
const COST = { 1: '1행동', 2: '2행동', 3: '3행동', reaction: '반응', free: '자유 행동', '1 to 3': '1~3행동', '1 to 2': '1~2행동', '2 to 3': '2~3행동' };
const cost = v => v == null || v === 'passive' ? '' : COST[v] || String(v).replace(/ ?hours?/, '시간').replace(/ ?minutes?/, '분').replace(/ ?days?/, '일');
const TRAD = { arcane: '비전', divine: '신성', occult: '오컬트', primal: '원시' };
const CATKO = { class: '클래스 재주', ancestry: '혈통 재주', general: '일반 재주', skill: '기술 재주', archetype: '아키타입 재주', classfeature: '클래스 특성', ancestryfeature: '혈통 특성' };

for (const r of J('data/derived/rules_glossary.json').rows) add('rules', r.slug, r.name_ko, r.name_en, r.desc_ko, { s: r.src });
const condShort = Object.fromEntries(J('data/derived/conditions.json').rows.map(r => [r.id, r]));
for (const r of Object.values(condShort)) { const d = PF2eData.get('conditions', r.id); add('conditions', r.id, r.name, r.en, d && d._desc_ko ? PF2eData.enrichDesc(d._desc_ko) : r.desc); }
for (const d of [].concat(Object.values(PF2eData.all('conditions')))) { const slug = d._slug || d.slug || (d.system && d.system.slug) || String(d.name_en || d.name).toLowerCase().replace(/[^a-z0-9]+/g, '-'); add('conditions', slug, d.name_ko || d.name, d.name_en || d.name, PF2eData.enrichDesc(d._desc_ko || '')); }
const A = mod('cs_pf2e_action.js', 'PF2eAction'); await A.init();
for (const a of A.actionList()) add('actions', a.id, a.name_ko, a.name_en, a.desc, { t: a.traits, m: line({ 행동: cost(a.cost) }) });
const S = mod('cs_pf2e_spell.js', 'PF2eSpell'); await S.init();
for (const s of S.spellList()) add('spells', s.id, s.name_ko, s.name_en, s.desc, { l: s.rank, t: s.traits, s: s.is_cantrip ? '캔트립' : s.is_focus ? '집중 주문' : '주문',
  m: line({ 전통: (s.traditions || []).map(t => TRAD[t] || t).join(', '), 시전: cost(s.actions), 사거리: s.range, 범위: s.area, 대상: s.target, 방어: s.defense }) });
const F = mod('cs_pf2e_feat.js', 'PF2eFeat'); await F.init();
for (const f of F.featList()) add('feats', f.id, f.name_ko, f.name_en, f.desc, { l: f.feat_level, t: f.traits, s: CATKO[f.category] || '재주',
  m: line({ 행동: f.actionType === 'passive' ? '' : cost(f.actionType === 'action' ? f.actions : f.actionType), '선행 조건': Array.isArray(f.prerequisites) ? f.prerequisites.join(', ') : f.prerequisites }) });
const E = mod('cs_pf2e_equip.js', 'PF2eEquip'); await E.init();
const leg = Object.fromEntries(E.legacyList().map(x => [x.id, x]));
for (const e of E.list()) { const g = leg[e.slug] || {}; add('equipment', e.slug, e.name_ko, e.name_en, PF2eData.enrichDesc(g.desc), { l: e.level, t: e.traits_ko, s: e.type_ko,
  m: line({ 가격: e.price, 부피: e.bulk, 피해: e.damage, 'AC 보너스': e.acBonus != null ? '+' + e.acBonus : '', 손: g.hands, 사거리: g.range ? g.range + (typeof g.range === 'number' ? '피트' : '') : '', 장전: g.reload, 범주: g.category, 그룹: g.group }) }); }
const ctx = { window: {}, document: {}, console }; vm.createContext(ctx); vm.runInContext(fs.readFileSync('cs_data.js', 'utf8') + ';this.T=TRAIT_DB', ctx);
for (const t of Object.values(ctx.T)) if (t.desc) add('traits', t.id, t.name_ko, t.name_en, '<p>' + t.desc.replace(/<\/?p>/g, '') + '</p>');
// 몬스터·위험요소는 요약만. 전체 능력치는 도감(Bestiary.html#id)에서 본다
const SRC = new Set(['monster-core', 'monster-core-2', 'npc-core']);
const sg = v => v == null || v === '' ? '' : (v >= 0 ? '+' : '') + v;
const load = p => J(p).rows;
for (const m of load('data/derived/creatures.json')) if (SRC.has(m.pack)) add('monsters', m.id, m.name_ko, m.name_en, '', { l: m.level, s: '몬스터', m: line({ AC: m.ac, HP: m.hp, 인내: sg(m.fort), 반사: sg(m.ref), 의지: sg(m.will), 지각: sg(m.perception) }) });
for (const h of load('data/derived/hazards.json')) add('monsters', h.id, h.name_ko, h.name_en, '', { l: h.level, s: '위험요소', m: line({ 은신: h.stealth ? sg(h.stealth) : '', AC: h.ac, HP: h.hp, 경도: h.hardness }) });
fs.writeFileSync('data/derived/rules_ref_en.json', JSON.stringify(EN));
fs.writeFileSync('data/derived/rules_ref.json', JSON.stringify({ note: '규칙 찾기(Rules.html) 검색 자료. tools/build_rules_ref.mjs 로 만든다. 손으로 고치지 말 것.', rows: out }));
const n = {}; out.forEach(r => n[r.c] = (n[r.c] || 0) + 1); console.log(n, (fs.statSync('data/derived/rules_ref.json').size / 1e6).toFixed(1) + 'MB');
const bad = out.filter(r => /@(UUID|link|Check|Damage)|\[\[/.test(r.d)); console.log('풀리지 않은 표기', bad.length, bad.slice(0, 5).map(r => r.c + '.' + r.id));
const be = Object.entries(EN).filter(([, v]) => /@\w+\[|\[\[/.test(v)); console.log('영어 원문', Object.keys(EN).length, (fs.statSync('data/derived/rules_ref_en.json').size / 1e6).toFixed(1) + 'MB', '풀리지 않은 표기', be.length, be.slice(0, 4).map(([k, v]) => k + ' ' + (v.match(/.{20}(@\w+\[|\[\[).{60}/) || [''])[0]));
