// 2026-12-23 사용자 결정 용어 일괄 적용(v0.403). dev 폴더에서: node tools/terms/terms_0403.mjs [--write]
// 다시 돌려도 바뀌는 것이 없어야 한다. 정본은 docs/용어집.md 「확정 용어」.
import fs from 'fs'; import { fixJosa } from './josa.mjs';
const W = process.argv.includes('--write'), stat = {}, samples = {};
const ls = (d, re) => fs.readdirSync(d).filter(f => re.test(f)).map(f => d + '/' + f);
const FILES = [...ls('data/store', /\.json$/), ...ls('data/derived', /\.json$/), ...ls('data/override', /\.json$/), ...ls('data/creatures', /ko\.json$/), 'data/locale.json', 'data/curated_effects.json', 'prereqs_db.js', 'tools/derive/guides_ko.json', ...ls('.', /^(cs_.*|class_features_db|gear-shell)\.js$/)].filter(f => fs.existsSync(f));
function rep(s, re, to, id) {
  return s.replace(new RegExp(re, 'g'), (...a) => { const m = a[0], off = a.find((x, i) => i && typeof x === 'number'); const src = a[a.length - 1]; const S = typeof src === 'string' ? src : a[a.length - 2];
    stat[id] = (stat[id] || 0) + 1; (samples[id] ||= []).push(S.slice(Math.max(0, off - 14), off + m.length + 10).replace(/\s+/g, ' ')); return to + '\u0001'; })
    .replace(/([^\u0001]{1,12})\u0001([가-힣]{0,5})/g, (m, w, r) => w + fixJosa(w, r)).replace(/\u0001/g, '');
}
const ALL = [ // 뜻이 하나뿐인 말: 모든 파일
  ['피니셔', '마무리'], ['무기 전문화', '무기 특화'], ['텔레파시적(?= )', '정신감응'], ['텔레파시적으로', '정신감응으로'], ['텔레파시', '정신감응'], ['한랭(?! (?:기후|지역))', '냉기'], ['헤어 스네어', '머리카락 올가미'], ['스네어(?! 드럼|를 연주)', '올가미'],
  ['진실(?:의)? 시야', '진시야'], ['발효 시간(?=가)', '잠복 시간'], ['발효 시간', '잠복 시간'], ['힘의 포격', '역장 포격'], ['(?:힘|역장)의 벽', '역장 벽'], ['힘의 화살', '역장 화살'],
  ['화려함(?= ?(?:특성|행동|액션))', '과시'], ['격노(?= (?:저항|상태(?![가-힣]{2})|특성|중(?![가-힣]))|하는 동안)', '분노'], ['(?<=바바리안의 )격노', '분노'],
  ['최상위 강타', '강타 (상급)'], ['상위 강타', '강타 (중급)'], ['댄디', '멋쟁이'], ['메딕', '의무병'], ['(?<!드)마셜(?!합|교| 피엔)', '통솔자'],
  ['격노 투척자', '분노한 투척자'], ['격노의 위협', '분노의 위협'], ['격노한 운동선수', '분노한 운동선수']];
const ONLY = { // 파일을 가려서
  'data/derived/rule_labels.json': [['격노', '분노']],
  'data/store/feats.json': [['마울러 헌신', '분쇄자 헌신'], ['바스티온 헌신', '보루 헌신'], ['센티넬 헌신', '파수꾼 헌신'], ['올가미 코만도', '올가미 특공대']],
  'prereqs_db.js': [['마울러', '분쇄자'], ['바스티온', '보루'], ['센티넬', '파수꾼']],
  'data/derived/effects.json': [['바스티온 헌신', '보루 헌신'], ['센티넬 헌신', '파수꾼 헌신'], ['마울러 헌신', '분쇄자 헌신']],
  'data/locale.json': [['상위 탄력 \\(\\+2\\)', '탄력 (중급, +2)'], ['최상 탄력 \\(\\+3\\)', '탄력 (상급, +3)'], ['(?:바스티온)(?= 헌신)', '보루'], ['센티넬(?= 헌신)', '파수꾼'], ['마울러(?= 헌신)', '분쇄자']],
  'cs_ui.js': [['상위 탄력 \\(\\+2\\)', '탄력 (중급, +2)'], ['최상 탄력 \\(\\+3\\)', '탄력 (상급, +3)']] };
for (const f of FILES) {
  const s0 = fs.readFileSync(f, 'utf8'); let s = s0;
  for (const [a, b] of [...ALL, ...(ONLY[f.replace('./', '')] || [])]) if (new RegExp(a).test(s)) s = rep(s, a, b, a);
  // Translocate 링크 라벨과 이름
  s = s.replace(/(spells\.translocate(?:\\?"[^>]*>|\]\{))순간이동/g, (m, p) => { stat.TL = (stat.TL || 0) + 1; return p + '공간 도약'; })
       .replace(/("slug":\s*"translocate",[^{}]{0,200}?"(?:name|name_ko|ko)":\s*")순간이동"/g, (m, p) => { stat.TLn = (stat.TLn || 0) + 1; return p + '공간 도약"'; });
  if (s !== s0) { if (f.endsWith('.json')) JSON.parse(s); if (W) fs.writeFileSync(f, s); console.log(W ? '씀' : '시험', f); }
}
{ // store: Translocate 이름
  const f = 'data/store/spells.json'; const r = fs.readFileSync(f, 'utf8'); const s = r.replace(/("name_en":\s*"Translocate",\s*"name_ko":\s*")순간이동"/, '$1공간 도약"'); console.log('Translocate 이름', s !== r); if (W && s !== r) fs.writeFileSync(f, s); }
{ // 아이콘 표: 새 이름으로도 찾게 한다(옛 이름은 둔다)
  const f = 'data/icon_map.json', r = fs.readFileSync(f, 'utf8'), im = JSON.parse(r); let n = 0;
  for (const k in im) { const m = im[k]; if (!m || typeof m !== 'object') continue; for (const o of Object.keys(m)) { let t = o; for (const [a, b] of ALL) t = t.replace(new RegExp(a, 'g'), b); if (t !== o && !(t in m)) { m[t] = m[o]; n++; } } }
  const ind = [null, 1, 2].find(i => r.startsWith(JSON.stringify(im, null, i).slice(0, 20))); if (W && n) fs.writeFileSync(f, JSON.stringify(im, null, ind) + (r.endsWith('\n') ? '\n' : '')); console.log('아이콘', n); }
for (const k in stat) { console.log('##', k, stat[k]); const u = [...new Set(samples[k] || [])]; for (let i = 0; i < Math.min(5, u.length); i++) console.log('   ', u[Math.floor(i * u.length / 5)]); }
