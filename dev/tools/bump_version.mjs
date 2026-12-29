// 버전 범프 — dev/ 에서 실행. 모든 캐시버스터(?v=) + 푸터 표시 + CHANGELOG 최신 v + cs_monster _IIMG_VER 를
// 단일 MAJOR.MINOR 값으로 통일한다. 버전 체계: dev=소수(0.1,0.2..), 운영 배포=정수(1.0,2.0..).
//   dev 마이너 범프 예) node tools/bump_version.mjs 0.2
//   운영 배포(메이저)  예) node tools/bump_version.mjs 1.0   ← /pf2e-deploy 가 호출
import fs from 'fs';

const ver = process.argv[2];
if (!ver || !/^\d+\.\d+$/.test(ver)) {
  console.error('usage: node tools/bump_version.mjs <MAJOR.MINOR>  (예: 0.2 / 1.0)');
  process.exit(1);
}

let total = 0;
// 1) 리터럴 ?v=<x> 캐시버스터 (HTML 진입/소비 파일 + icon_map fetch)
for (const f of fs.readdirSync('.')) {
  if (!/\.(html|js)$/.test(f)) continue;
  let s = fs.readFileSync(f, 'utf8');
  const hits = (s.match(/\?v=[0-9.]+/g) || []).length;
  if (!hits) continue;
  s = s.replace(/\?v=[0-9.]+/g, '?v=' + ver);
  fs.writeFileSync(f, s);
  total += hits;
  console.log(`  ${f}: ?v= ${hits}곳`);
}

// 2) index.html — 푸터 표시 span
if (fs.existsSync('index.html')) {
  let s = fs.readFileSync('index.html', 'utf8');
  s = s.replace(/>v[0-9.]+</, '>v' + ver + '<');                                  // 기어 푸터
  fs.writeFileSync('index.html', s);
  console.log('  index.html: 푸터 span');
}

// 2b) changelog.js — CHANGELOG 최신 항목 v (공유 데이터, gear-shell.js가 렌더)
if (fs.existsSync('changelog.js')) {
  let s = fs.readFileSync('changelog.js', 'utf8');
  s = s.replace(/(window\.CHANGELOG\s*=\s*\[\s*\{\s*v:\s*')[0-9.]+(')/, `$1${ver}$2`);  // 최신 항목 v
  // 업데이트 로그는 최신 20개만 남긴다
  const entries = s.split(/^(?=  \{ v: ')/m);
  if (entries.length > 21) s = entries.slice(0, 21).join('') + '];\n';
  fs.writeFileSync('changelog.js', s);
  console.log(`  changelog.js: CHANGELOG[0].v (${Math.min(entries.length - 1, 20)}개)`);
}

// 3) cs_monster.js — 동적 캐시버스터 변수
if (fs.existsSync('cs_monster.js')) {
  let s = fs.readFileSync('cs_monster.js', 'utf8');
  s = s.replace(/(const _IIMG_VER = ')[0-9.]+(')/, `$1${ver}$2`);
  fs.writeFileSync('cs_monster.js', s);
  console.log('  cs_monster.js: _IIMG_VER');
}

// 4) sw.js — 서비스워커 캐시명에 앱버전 반영(배포마다 구 캐시 무효화 → stale 자산/데이터 방지)
if (fs.existsSync('sw.js')) {
  let s = fs.readFileSync('sw.js', 'utf8');
  s = s.replace(/(const CACHE = ')[^']+(')/, `$1pathforge-${ver}$2`);
  fs.writeFileSync('sw.js', s);
  console.log('  sw.js: CACHE 버전');
}

// 복귀 시 버전 체크용 경량 엔드포인트(index.html visibilitychange 핸들러가 조회)
fs.writeFileSync('version.json', JSON.stringify({ v: ver }) + '\n');
console.log('  version.json: v');

console.log(`\n✓ 버전 통일 → ${ver} (리터럴 ?v= ${total}곳 + 푸터 + CHANGELOG + _IIMG_VER + sw CACHE + version.json)`);
