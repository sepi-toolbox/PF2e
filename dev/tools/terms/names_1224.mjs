// 2026-12-24 이름 다시 보기: 12-22에 완역본 이름을 그대로 따라 넣으면서 이름답지 않게 된 것(부사·형용사 토막, 문장, 뜻이 어긋난 것,
//   규칙 용어와 어긋난 것, 서로 겹치는 것)을 영어 원문·옛 이름과 견주어 고친다. dev 폴더에서: node tools/terms/names_1224.mjs [--write]
//   이름(store name_ko)과, 다른 파일에 구워진 참조 글자(data-ref 스팬·@link 라벨)를 함께 바꾼다. 다시 돌려도 바뀌는 것이 없어야 한다.
import fs from 'fs'; import { fixJosa } from './josa.mjs';
const W = process.argv.includes('--write');
const T = {
spells: `
Daze=정신 혼란
Stupefy=혼미
Slow=감속
Deafness=청각 상실
Harm=해악
Animal Messenger=동물 전령
Aqueous Orb=물 구체
Blood Vendetta=피의 복수
Fleet Step=날렵한 발걸음
Feet to Fins=발을 지느러미로
Hand of the Apprentice=견습생의 손
Community Restoration=공동체 회복
Captivating Adoration=매혹적인 흠모
Cornucopia=풍요의 뿔
Creative Splash=창의적 물보라
Summon Celestial=천상체 소환
Summon Entity=존재 소환
Enduring Might=버티는 힘
Entangling Flora=얽어매는 식물
Environmental Endurance=환경 견디기
Forbidding Ward=금지의 결계
Gecko Grip=도마뱀붙이 붙잡기
Acid Grip=산성 손아귀
Gouging Claw=할퀴는 발톱
Mislead=유인 환영
Oaken Resilience=참나무의 강인함
Overstuff=과식
Peaceful Bubble=평화로운 거품
Pet Cache=반려동물 보관소
Phase Familiar=사역마 위상 이동
Pied Piping=홀리는 피리 연주
Pinpoint=위치 특정
Project Image=환영 투사
Protector's Sphere=수호자의 구체
Pummeling Rubble=쇄석 폭격
Raise Dead=망자 되살리기
Resurrect=부활
Read Omens=징조 읽기
Rebuke Death=죽음 물리치기
Ring of Truth=진실의 울림
Runic Body=룬의 몸
Runic Weapon=룬 무기
Scouting Eye=정찰의 눈
Share Life=생명 공유
Metamorphosis=변신
Shifting Form=형태 변화
Sound Body=건강한 몸
Spellwrack=주문 붕괴
Spider Sting=거미 독침
Stabilize=안정화
Stoke the Heart=가슴에 불 지피기
Subconscious Suggestion=잠재의식 암시
Sudden Shift=갑작스러운 이동
Sure Footing=확고한 발디딤
Telekinetic Projectile=염동 투사체
Touch of Obedience=복종의 손길
Touch of Undeath=언데드의 손길
Touch of the Moon=달의 손길
True Target=정확한 표적
Vampiric Exsanguination=흡혈 방혈
Vibrant Thorns=생동하는 가시
Waking Nightmare=깨어 있는 악몽
Agile Feet=기민한 발
Ant Haul=개미 운반
Animal Vision=동물 시야
Appearance of Wealth=재물의 환영
Awaken Animal=동물 각성
Blanket of Stars=별빛 담요
Blight=황폐화
Chthonian Wrath=지저의 분노
Cloak of Shadow=그림자의 망토
Competitive Edge=경쟁 우위
Crisis of Faith=신앙의 위기
Destructive Aura=파괴의 오라
Embed Message=전언 심기
Goblin Pox=고블린 수두
Grim Tendrils=음산한 촉수
House of Imaginary Walls=상상의 벽으로 지은 집
Levitate=공중 부양
Migration=대이동
Nature's Bounty=자연의 풍요
Overwhelming Presence=압도적 존재감
Planar Displacement=차원 전위
Interplanar Teleport=차원 간 순간이동
Primal Call=원시의 부름
Repulsion=척력
Shape Wood=나무 빚기
Electric Arc=전기 아크
Aerial Form=공중 형태
Clairaudience=투청
Loremaster's Etude=로어마스터의 에튀드
Phantom Pain=환상통
`,
feats: `
Arcane Sense=비전 감각
Bounce Back=다시 일어서기
Bargain Hunter=흥정꾼
Blind-Fight=암중 전투
Channel Smite=채널 징벌
Smite=징벌
Rebounding Smite=되튀는 징벌
Dazing Blow=정신 혼란 타격
Deep Lore=심오한 지식
Deny Advantage=이점 거부
Dispelling Slice=해제 베기
Dueling Parry=결투 튕겨내기
Twin Parry=쌍수 튕겨내기
Selfless Parry=이타적인 튕겨내기
Experienced Professional=노련한 직업인
Expert Spellcaster=전문가 주문 시전자
Master Spellcaster=달인 주문 시전자
Legendary Spellcaster=전설 주문 시전자
Fleet=빠른 발
Harming Hands=해악의 손
Harmlessly Cute=무해한 귀여움
Hazard Finder=위험 탐지
Trap Finder=함정 탐지
Iron Fists=무쇠 주먹
Loremaster's Etude=로어마스터의 에튀드
Planar Survival=차원 간 생존
Read Lips=독순술
Ride=승마
Streetwise=세상 물정
Subtle Theft=은밀한 도둑질
Two-Weapon Flurry=이중 무기 연타
Impossible Flurry=불가능한 연타
Very Sneaky=아주 은밀함
Very, Very Sneaky=아주, 아주 은밀함
Wildsong=야생의 노래
Even the Odds=열세 뒤집기
Never Tire=지칠 줄 모르는 몸
Sense the Unseen=보이지 않는 것 감지
Exhort the Faithful=신자 독려
Lighter than Air=공기보다 가벼운 몸
Bone Investiture=뼈 두르기
Embrace the Pain=고통 끌어안기
Side by Side (Ranger)=나란히 서기 (레인저)
Side by Side (Druid)=나란히 서기 (드루이드)
No Cause for Alarm=놀랄 것 없다
Armor Specialist=갑옷 특화
Pied Piping=홀리는 피리 연주
House of Imaginary Walls=상상의 벽으로 지은 집
Ward Medic=병동 의무병
`,
actions: `
Stitching Strike=꿰매는 타격
`,
equipment: `
Hand Crossbow=손 석궁
Heavy Crossbow=중석궁
Lance=랜스
Main-Gauche=망고슈
Maul=마울
Cane=보행 지팡이
Orc Necksplitter=오크 목가르개
Quartz, milky, rose, or smoky=석영 (유백색·장밋빛·연기색)
`,
heritages: `
Death Warden Dwarf=죽음지기 드워프
Deep Orc=심층 오크
Irongut Goblin=무쇠창자 고블린
Jinxed Halfling=불운을 부리는 하플링
Rainfall Orc=빗줄기 오크
Razortooth Goblin=면도날 이빨 고블린
`,
backgrounds: `
Acolyte=복사
Charlatan=협잡꾼
Cultist=광신도
Tinker=땜장이
Ward=맡겨진 아이
Nomad=유목민
Barrister=변호사
Guard=경비병
Field Medic=야전 의무병
`,
};
// 재주 이름 안의 띄어쓰기·표기 통일
const FEAT_RE = [[/주문시전$/, '주문 시전'], [/주문시전 /, '주문 시전 '], [/엘드리치 아처/, '엘드리치 궁수'], [/위저드 마법 주문 시전/, '위저드 주문 시전']];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pairs = [];   // {cat, slug, en, old, neu}
let changed = 0;
for (const cat of Object.keys(T)) {
  const f = `data/store/${cat}.json`; let raw = fs.readFileSync(f, 'utf8'); const rows = JSON.parse(raw);
  const want = new Map(T[cat].trim().split('\n').map(l => { const i = l.lastIndexOf('='); return [l.slice(0, i), l.slice(i + 1)]; }));
  const seen = new Set();
  for (const r of rows) {
    let neu = want.get(r.name_en); if (neu != null) seen.add(r.name_en);
    if (neu == null && cat === 'feats') { let n = r.name_ko || ''; for (const [a, b] of FEAT_RE) n = n.replace(a, b); if (n !== r.name_ko) neu = n; }
    if (neu == null || neu === r.name_ko) continue;
    const old = r.name_ko;
    // 그 항목의 name_ko 줄만 바꾼다(줄 단위 교체, 파일 모양 유지)
    const re = new RegExp(`("name_en":\\s*${esc(JSON.stringify(r.name_en))},\\s*"name_ko":\\s*)${esc(JSON.stringify(old))}`);
    if (!re.test(raw)) { console.log('!! 줄을 못 찾음', cat, r.name_en); continue; }
    raw = raw.replace(new RegExp(re.source, 'g'), (m, p) => p + JSON.stringify(neu));
    pairs.push({ cat, slug: r.system?.slug, en: r.name_en, old, neu }); changed++;
  }
  for (const k of want.keys()) if (!seen.has(k)) console.log('!! 표에 있는데 데이터에 없음', cat, k);
  JSON.parse(raw); if (W) fs.writeFileSync(f, raw);
}
console.log('이름 ' + changed + '개' + (W ? ' 바꿈' : ' 바뀔 예정'));
// 다른 파일에 구워진 참조 글자
const ls = (d, re) => fs.existsSync(d) ? fs.readdirSync(d).filter(x => re.test(x)).map(x => d + '/' + x) : [];
const FILES = [...ls('data/store', /\.json$/), ...ls('data/derived', /\.json$/), ...ls('data/override', /\.json$/), ...ls('data/creatures', /ko\.json$/), 'data/locale.json'].filter(f => fs.existsSync(f) && !/old_names/.test(f));
let baked = 0;
for (const f of FILES) {
  const s0 = fs.readFileSync(f, 'utf8'); let s = s0;
  for (const p of pairs) {
    if (!p.slug || s.indexOf(p.old) < 0) continue;
    const ref = esc(`${p.cat}.${p.slug}`);
    s = s.replace(new RegExp(`(data-ref=\\\\?"${ref}\\\\?"[^>]*>)${esc(p.old)}(</span>)([가-힣]{0,3})`, 'g'), (m, a, b, rest) => { baked++; return a + p.neu + b + fixJosa(p.neu, rest); });
    s = s.replace(new RegExp(`(@link\\[${ref}\\]\\{)${esc(p.old)}(\\})([가-힣]{0,3})`, 'g'), (m, a, b, rest) => { baked++; return a + p.neu + b + fixJosa(p.neu, rest); });
  }
  if (s !== s0) { if (f.endsWith('.json')) JSON.parse(s); if (W) fs.writeFileSync(f, s); console.log(W ? '씀' : '시험', f); }
}
console.log('구워진 참조 ' + baked + '곳');
// 이름이 다른 파일에 글자로 따로 적힌 곳(파생 데이터의 이름 칸·효과 이름·설명문 속 언급). 다른 뜻으로 쓰일 일이 없는 글자만 통째로 바꾼다.
const GLOBAL = [
  ['전문가 주문시전', '전문가 주문 시전자'], ['달인 주문시전', '달인 주문 시전자'], ['전설 주문시전', '전설 주문 시전자'], ['주문시전', '주문 시전'],
  ['도마뱀붙이 손잡기', '도마뱀붙이 붙잡기'], ['지식 달인의 에튀드', '로어마스터의 에튀드'], ['세계 간 순간이동', '차원 간 순간이동'], ['가족 회복', '공동체 회복'],
  ['산성 집게', '산성 손아귀'], ['정밀 대상', '정확한 표적'], ['안정 발디딤', '확고한 발디딤'], ['문자 몸', '룬의 몸'], ['문자 무기', '룬 무기'], ['정찰 눈', '정찰의 눈'],
  ['심장 격려', '가슴에 불 지피기'], ['청각 투시', '투청'], ['방해 식물', '얽어매는 식물'], ['하늘 짐승 형태', '공중 형태'], ['금지의 수호(?!부)', '금지의 결계'], ['혈의 복수', '피의 복수'],
  ['개미의 짐꾼', '개미 운반'], ['참나무 강인(?!함)', '참나무의 강인함'], ['외부 균열의 분노', '지저의 분노'], ['피해 분담', '생명 공유'], ['암울한 촉수', '음산한 촉수'],
  ['축제의 뿔피리', '풍요의 뿔'], ['해로움', '해악'], ['해로운 손', '해악의 손'], ['고블린 천연두', '고블린 수두'], ['이점 부정', '이점 거부'], ['야생노래', '야생의 노래'],
  ['불리할수록 빛나는', '열세 뒤집기'], ['거리 지혜', '세상 물정'], ['쌍수 방어', '쌍수 튕겨내기'], ['결투 방어', '결투 튕겨내기'], ['채널 강타', '채널 징벌'], ['함정 탐지기', '함정 탐지'],
  ['징벌의 강타', '징벌'], ['입술 읽기', '독순술'], ['핸드 석궁', '손 석궁'], ['중 석궁', '중석궁'], ['창기병 창', '랜스'], ['메인 고쉬', '망고슈'], ['오크 목 찍기', '오크 목가르개'],
  ['면도이빨 고블린', '면도날 이빨 고블린'], ['우림 오크', '빗줄기 오크'], ['강철위장 고블린', '무쇠창자 고블린'], ['철위장 고블린', '무쇠창자 고블린'], ['심연 오크', '심층 오크'],
  ['야전 의무관', '야전 의무병'], ['병동 의무관', '병동 의무병'], ['법정 변호사', '변호사'], ['귀머거리 상태', '실청 상태'],
  // 효과 이름·이름 칸에만 있는 것(앞뒤를 가려서)
  ['((?:주문 효과|효과|자세): )순발력', '$1날렵한 발걸음'], ['((?:주문 효과|효과|자세): )힘의 손', '$1견습생의 손'], ['((?:주문 효과|효과|자세): )민첩한 발(?!걸)', '$1기민한 발'],
  ['((?:주문 효과|효과|자세): )보호의 권능', '$1수호자의 구체'], ['((?:주문 효과|효과|자세): )지속하는 힘', '$1버티는 힘'], ['((?:주문 효과|효과|자세): )달의 접촉', '$1달의 손길'],
  ['((?:주문 효과|효과|자세): )사역마 위상(?! 이동)', '$1사역마 위상 이동'], ['((?:주문 효과|효과|자세): )경쟁심', '$1경쟁 우위'],
  ['("(?:name_ko|ko|name)":\\s*")전기 호(")', '$1전기 아크$2'], ['("(?:name_ko|ko|name)":\\s*")말라죽음(")', '$1황폐화$2'], ['("(?:name_ko|ko|name)":\\s*")자연의 부름(")', '$1원시의 부름$2'],
  ['("(?:name_ko|ko|name)":\\s*")염동 투사(")', '$1염동 투사체$2'], ['("(?:name_ko|ko|name)":\\s*")압도적 존재(")', '$1압도적 존재감$2'],
];
const JS = fs.readdirSync('.').filter(x => /\.js$/.test(x) && !/^(changelog|sw)\.js$/.test(x));
let glob = 0; const gstat = {};
for (const f of [...FILES, ...JS]) {
  const s0 = fs.readFileSync(f, 'utf8'); let s = s0;
  for (const [a, b] of GLOBAL) {
    const re = new RegExp(a + '([가-힣]{0,3})', 'g'); if (!new RegExp(a).test(s)) continue;
    s = s.replace(re, (...m) => { const rest = m[m.length - 3]; const groups = m.slice(1, m.length - 3); let to = b.replace(/\$(\d)/g, (x, i) => groups[i - 1]);
      glob++; gstat[a] = (gstat[a] || 0) + 1; const word = to.replace(/"$/, ''); return to + (/"$/.test(to) ? rest : fixJosa(word, rest)); });
  }
  if (s !== s0) { if (f.endsWith('.json')) JSON.parse(s); if (W) fs.writeFileSync(f, s); console.log(W ? '씀' : '시험', f); }
}
console.log('글자로 적힌 곳 ' + glob + '곳', JSON.stringify(gstat));
// 아이콘 표: 새 이름으로도 찾게(옛 이름 열쇠는 둔다)
{ const f = 'data/icon_map.json', r = fs.readFileSync(f, 'utf8'), im = JSON.parse(r); let n = 0;
  for (const k in im) { const m = im[k]; if (!m || typeof m !== 'object') continue; for (const p of pairs) if (m[p.old] && !m[p.neu]) { m[p.neu] = m[p.old]; n++; } }
  const ind = [null, 1, 2].find(i => r.startsWith(JSON.stringify(im, null, i).slice(0, 20)));
  if (W && n) fs.writeFileSync(f, JSON.stringify(im, null, ind) + (r.endsWith('\n') ? '\n' : '')); console.log('아이콘 표 ' + n + '개 열쇠 추가'); }
fs.writeFileSync('/private/tmp/claude-501/s/981192187045/scratchpad/renamed_pairs.json', JSON.stringify(pairs, null, 1));
