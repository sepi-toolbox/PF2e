// 문장 검수에서 찾은 낱개 흠 (2026-12-24) — 글자 그대로 바꿈. 이미 바뀐 곳은 건너뜀.
//   node tools/retrans/fixes_1224.mjs [--write]
import fs from 'fs';
const ROOT = new URL('../../', import.meta.url).pathname; const W = process.argv.includes('--write');
// [파일들, 옛 글, 새 글]
const FIX = [
  [['data/store/spells.json'], '정해진 곳에 눈을 만드는 대신 대상의 바로 위에 눈을 만듭니다.', '500피트 안의 정해진 곳에 눈을 만드는 대신 대상의 바로 위에 눈을 만듭니다.', '500피트 안의 정해진'],   // Scrying: 거리 빠짐
  [['data/store/equipment.json'], '하나에서 둘으로 늘리는', '하나에서 둘로 늘리는'],
  [['data/store/feats.json', 'data/derived/class_features.json', 'data/derived/subclasses.json'], '표에는 Monster Core의 용이', '표에는 몬스터 코어의 용이'],
  [['data/store/feats.json', 'data/derived/class_features.json'], '영역은 Lost Omens Divine Mysteries에 있습니다', '영역은 「로스트 오멘: 신성한 신비」에 있습니다'],
  [['data/store/feats.json'], '<em>Player Core</em>의 영역', '플레이어 코어의 영역'],
  [['data/store/feats.json'], 'GM Core나 이 책에 나온', 'GM 코어나 이 책에 나온'],
  [['data/store/spells.json'], '(<em>GM Core</em> 90, 96)', '(GM 코어 90, 96쪽)'],
  // 교리 이름: 정본은 수도원 클레릭 / 전투 사제
  [['data/store/feats.json', 'data/derived/class_features.json'], '세 번째 교리 (은둔 클레릭)', '세 번째 교리 (수도원 클레릭)'],
  [['data/store/feats.json', 'data/store/equipment.json'], '은둔 클레릭', '수도원 클레릭'],
  [['data/store/feats.json'], '수도원 클레릭이나 전사 클레릭 외의', '수도원 클레릭이나 전투 사제 외의'],
  [['data/store/feats.json', 'data/derived/class_features.json'], '다른 어떤 전사 사제보다도', '다른 어떤 전투 사제보다도'],
];
let n = 0; const cache = {};
for (const [files, a, b, done] of FIX) for (const f of files) {
  let s = cache[f] ?? (cache[f] = fs.readFileSync(ROOT + f, 'utf8'));
  // JSON 안에서는 따옴표·꺾쇠가 그대로이므로 글자 그대로 찾는다
  if (done && s.includes(done)) continue;
  const k = s.split(a).length - 1; if (!k) { if (!s.includes(b)) console.log('못 찾음:', f, a); continue; }
  cache[f] = s.split(a).join(b); n += k;
}
for (const [f, s] of Object.entries(cache)) { JSON.parse(s); if (W) fs.writeFileSync(ROOT + f, s); }
console.log(`고친 곳 ${n}`);
