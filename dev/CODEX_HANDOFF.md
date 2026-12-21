# Codex 작업 요청서 — Pathforge 화면을 Pathbuilder와 맞추기

작성 2026-12-21 · 기준 판 dev v0.354 · 작성: Claude(이 저장소에서 계산·데이터·내보내기 쪽을 맡아 온 쪽)

## 1. 무엇을 부탁하는가

Pathforge는 패스파인더 2판 캐릭터 시트 웹앱이다. 종이 캐릭터 시트를 대신하는 것이 목적이고, 지금 손보는 것은 플레이어 시트뿐이다.

사용자의 방침은 이렇다. **화면의 구성과 쓰는 법은 Pathbuilder 2e와 같게 하고, 보이는 디자인(색·글꼴·양피지 느낌)은 Pathforge 것을 그대로 둔다.** 지금 구성을 지키려고 애쓸 필요는 없다.

지난 작업에서 탭 구성을 Pathbuilder처럼 바꿨지만, 나는 실제 Pathbuilder를 열어 보지 못했다(창 없는 크롬에는 봇 확인 화면이 떠서 들어가지 않았다). 그래서 공개된 앱스토어 화면 8장과 기억으로 맞췄고, 사용자는 "뭘 맞춘 건지 모르겠다"고 했다. 컴퓨터를 직접 조작할 수 있는 쪽이 필요한 이유다.

부탁하는 일은 세 가지다.

1. **대조** — 실제 Pathbuilder와 Pathforge dev를 나란히 열고, 탭마다 구성과 쓰는 법이 어디가 다른지 적는다.
2. **동작 시험** — Pathforge의 단추를 실제로 눌러 본다. 눌러도 아무 일이 없거나, 넣었는데 안 보이거나, 창이 안 닫히는 곳을 찾는다.
3. **고치기** — 찾은 차이와 고장을 고치고, 고친 뒤 화면을 다시 찍어 확인하고, dev에 올린다.

끝의 기준: 5절의 탭 표에 있는 모든 줄에 대해 "실제 Pathbuilder 화면과 나란히 놓은 그림"이 있고, 남은 차이는 전부 "일부러 다르게 둔 것" 목록에 이유와 함께 적혀 있다.

## 2. 일을 나누는 선

| | 맡는 쪽 |
|---|---|
| 화면 배치·탭·창·단추·문구, 그것을 그리는 코드 | **Codex** |
| 실제 Pathbuilder와의 대조, 눌러 보는 시험 | **Codex** |
| 수치 계산(`core/`), 데이터(`data/`), Foundry 내보내기·가져오기 | Claude |

이 작업이 끝날 때까지 Claude 쪽은 화면 파일(`index.html`, `cs_ui.js`, `cs_modal.js`의 그리는 부분)을 건드리지 않는다. 화면을 고치다 수치가 틀린 것을 발견하면 고치지 말고 보고에 적는다(어느 캐릭터, 어느 칸, 기대한 값). 계산은 Foundry 수치와 80개 표본으로 맞춰 둔 것이라 화면 쪽에서 바꾸면 검사가 깨진다.

## 3. 시작하기

- 저장소: `sepi-toolbox/PF2e` (공개), 가지 `main`. 저장소 뿌리는 운영 사이트이고 **`dev/` 폴더만 고친다.**
- dev 사이트: https://pathforge.kr/dev/ — `main`의 `dev/`가 그대로 나온다. 올리면 1~2분 뒤 반영되고, `https://pathforge.kr/dev/version.json`으로 판을 확인한다.
- 내려받아 로컬에서 보기: `cd dev && sh tools/oracle/serve.zsh` → `http://localhost:8899/index.html`. 끌 때는 `kill $(cat ${TMPDIR:-/tmp}/pf-oracle/http.pid)`.
- 앱은 모드 고르는 화면으로 시작한다. 「플레이어」로 들어간다. 로그인 없이 다 써 볼 수 있다.
- 채워진 캐릭터가 필요하면: 오른쪽 위 ⚙ → 「⬆ Foundry 캐릭터 가져오기」 → `dev/tools/oracle/actors/`의 파일을 고른다. 추천 — `P-fighter-gear.json`(룬 붙은 무기·갑옷·방패), `S-cleric-prep.json`(준비 시전자·신격), `R-sorcerer-known.json`(자발 시전자), `L-wizard-cleric.json`(주문 시전 헌신), `monk-10.json`(비무장), 그 밖에 16개 클래스 × 레벨 1·5·10·15·20.
- Pathbuilder: https://pathbuilder2e.com/app.html 을 **사람이 쓰는 보통 브라우저 창**으로 연다. 봇 확인이 뜨면 우회 수단을 쓰지 말고 사용자에게 알린다.

사용자 컴퓨터에서 지킬 것:

- 브라우저에 사용자의 Pathbuilder 캐릭터와 Pathforge 캐릭터가 들어 있을 수 있다. **있는 것은 열어 보기만 하고 고치거나 지우지 않는다.** 대조용 캐릭터는 양쪽 모두 새로 만든다. Pathforge에서 ⚙ 안의 「초기화」는 지금 열린 캐릭터를 비우므로 새 캐릭터에서만 누른다.
- 포트 30000에서 도는 Foundry는 사용자가 쓰는 것이다. 끄거나 설정을 바꾸지 않는다.
- 직접 띄운 프로그램만 끈다. 시험용 브라우저와 서버는 확인이 끝나면 바로 끈다(오래 켜 두면 맥이 뜨거워진다고 사용자가 여러 번 지적했다).
- 사용자의 이름·메일 같은 개인 정보를 커밋, 문서, 바깥 서비스에 적지 않는다. 이 저장소는 공개다.
- Pathbuilder 화면 그림은 대조에만 쓰고 저장소에 올리지 않는다. Pathbuilder의 그림·아이콘·문구를 가져다 쓰지도 않는다.

## 4. 반드시 지킬 화면 규칙

- **눈에 보이는 `<select>`(드롭다운)를 쓰지 않는다.** 고르는 것은 칩이나 줄을 누르면 고르는 창이 뜨는 식이다(`_openChoicePicker`). 사용자가 앱 전체에서 없애라고 했다.
- 디자인은 지금 것을 쓴다. 새 색·새 글꼴·새 아이콘 묶음을 들이지 않는다. 있는 클래스(`.card`, `.tag`, `.add-btn`, `.teml-scale`, `.pbr`/`.stat-break`, `.growth-slot` …)를 먼저 찾아 쓴다.
- 창을 찾을 때 `document.querySelector('.modal')`를 쓰지 않는다. 페이지에 `.modal`이 여러 개라 엉뚱한 것이 잡혀 창이 아예 안 열린 적이 있다. `#modal-overlay` 안에서 찾는다(`document.getElementById('modal-body').parentNode`, `#modal-overlay .modal-footer`).
- 화면 문구는 한국어다. 영어 표시 전환(⚙ 안)이 있으므로 이름 옆의 영어 병기를 지우지 않는다.
- 화면에 나오는 말은 게임 용어집을 따른다 — 명중 굴림, 능력치 증강, 판정, 숙련(T 훈련·E 전문가·M 달인·L 전설), 크리처. 새 용어를 만들지 말고 화면에 이미 있는 말을 쓴다.
- 「옮긴다」는 것은 옛 자리에서 지우고 새 자리에 넣는 것 둘 다다. 새 자리에 넣기만 하고 옛 것을 남기면 사용자 눈에는 바뀐 게 없다.
- 고쳤다고 말하기 전에 그 화면을 실제로 열어 그림으로 확인한다. "이미 같다"는 말은 나란히 놓은 그림이 있을 때만 한다.

## 5. 지금 상태 (v0.352~0.354에서 바꾼 것)

화면 틀: 데스크톱은 왼쪽에 빌드(`#sidebar`)가 늘 떠 있고 오른쪽에 탭 한 줄(`#right-tabs`)과 내용(`#right-content`)이 있다. 휴대폰 너비(900px 이하)에서는 맨 위에 탭 한 줄이 붙어 있고 「빌드」도 탭 하나가 된다. 예전의 가운데 칸과 휴대폰 아래 아이콘 줄은 없앴다.

| Pathbuilder | Pathforge 탭 | 지금 들어 있는 것 | 무엇을 보고 맞췄나 |
|---|---|---|---|
| BUILD | 빌드 | 혈통·배경·클래스 → 레벨별 묶음(능력치 증강·기술 훈련·클래스 스킬 원형 단추, 유산, 재주 칸, 클래스 특성) | 앱스토어 화면 |
| ABOUT | 정보 | 초상, 이름, 레벨, XP, 영웅 점수, 능력치, 속도, 크기, 신격, 언어, 메모 | 기억 |
| DEFENSE | 방어 | AC·HP·방패·빈사/부상·저항·내성, 갑옷 숙련, 갑옷 카드, 방패 카드, 여벌 갑옷·방패 | 기억 |
| OFFENSE | 공격 | 지각·클래스 DC, 무기 숙련, 「무기 추가」「행동 보기」, 무기 카드, 비무장·타고난 공격 | 앱스토어 화면 |
| GEAR | 장비 | 소지금, 부피, 장비 목록, 「장비 추가」(전체·장비·소모품·탄환·보물·룬), 「배낭 추가」 | 기억 |
| SKILLS | 기술 | 기술 줄(이름 +합계 … 갑옷 불이익·T E M L·능력/숙련/장비), 지식 | 앱스토어 화면 |
| SPELLS | 주문 | 아래 탭: 주문·(신성 원천)·집중 주문·선천적 주문·의식 | 고르는 창만 앱스토어 화면, 나머지는 기억 |
| PETS | 동료 | 동물 동료, 사역마 | 기억 |
| FEATS | 없음 | 6절 참고 | — |
| (OFFENSE의 View Actions) | 행동 | 행동 목록. 「공격」 탭의 「행동 보기」도 여기로 온다 | 6절 참고 |

**「기억」이라고 적힌 줄이 가장 틀렸을 가능성이 크다.** 데스크톱 웹 Pathbuilder의 전체 배치(빌드가 늘 떠 있는지, 탭이 어디 있는지)도 화면 자료 없이 정했다.

앱스토어 화면에서 확인한 Pathbuilder의 모습(휴대폰 앱 기준, 웹과 다를 수 있다):

- 머리줄 「≡ 이름 - 클래스 레벨」, 그 아래 탭 한 줄 BUILD · ABOUT · DEFENSE · OFFENSE · GEAR · SKILLS · SPELLS · PETS · FEATS.
- BUILD는 Character Name → Ancestry → Background → Class로 시작하고, 그 아래 LEVEL 띠마다 원형 단추(Ability Boosts, Class Skill, Skill Training)와 Heritage, 재주, 클래스 특성이 온다.
- OFFENSE는 Perception 줄(주사위, +값, T E M L, Wis/Prof/Item) → Add Weapon · View Actions → 무기 카드(이름, 특성, 명중 줄 + T E M L + Str/Prof/Item, 피해 줄, 맨 아래 Roll · Options · Runes · Info · Stow · X).
- SKILLS는 한 줄에 이름, +합계, (Armor), T E M L, Abil/Prof/Item.
- 무기 고르는 창은 탭 Proficient · Standard · Magic · Custom, 아래에 PRD · Cancel · Give · Buy. 재주 고르는 창은 Class · Dedication · Archetype · All. 주문 고르는 창은 전통별.

이번에 함께 고친 고장(다시 생기지 않았는지 눌러 볼 것): 「장비 추가」가 무기 칸으로 열려, 거기서 받은 갑옷·방패가 어느 탭에도 안 보이던 것 / 새 캐릭터가 0원이라 「구매」가 경고만 띄우던 것(지금은 15 gp로 시작) / 살 때 금화가 백금화로 바뀌던 것 / 신격·언어·메모를 넣을 자리가 아예 없던 것 / 의식 주문이 없던 것.

## 6. 정해진 것과 물어야 하는 것

사용자가 이미 정한 것 — 바꾸지 않는다:

- 플레이어 시트만 한다. 마스터 쪽(지도, 세션 연동)은 손대지 않는다.
- 수치를 손으로 고치는 칸은 남긴다. 다만 그것을 중심으로 화면을 짜지 않는다.
- Foundry 내보내기·가져오기는 남긴다(⚙ 안). 예전의 데이터 백업·복원 단추는 없앴다.
- 무기는 「공격」, 갑옷·방패는 「방어」, 나머지는 「장비」 탭에 보인다.
- 캐릭터를 만드는 모든 선택은 빌드에서 한다. 클래스 고르는 창에는 설명만 있다.
- 옛 저장 형식은 지키지 않아도 된다.

Pathbuilder와 일부러 다르게 둔 것 — 사용자 답을 아직 못 받았다. **혼자 정하지 말고 대조 결과와 함께 사용자에게 묻는다:**

- FEATS 탭이 없다. 지난 7월에 사용자가 재주 탭을 없애라고 했고, 재주는 빌드에서 고르고 그 자리에서 읽는다.
- 「행동」이 탭으로 따로 있다. Pathbuilder는 OFFENSE 안의 View Actions다.

대조하다 보면 이런 판단 거리가 더 나온다(예: Pathbuilder에 있지만 우리 규칙 범위 밖인 기능, 유료 기능, 커스텀 무기). 구성과 쓰는 법이 걸린 것은 Pathbuilder를 따르고, 기능을 새로 만들어야 하는 것은 목록으로 모아 묻는다.

## 7. 할 일

### 가. 대조 — 탭마다 실제 Pathbuilder와 나란히

같은 캐릭터를 양쪽에 만든다(예: 인간 파이터 5레벨에 롱소드·갑옷·방패, 그리고 주문 쓰는 캐릭터 하나). 데스크톱 너비와 휴대폰 너비(390 안팎) 둘 다 본다. 탭마다 다음을 본다.

- 들어 있는 항목과 **순서**. 무엇이 위에 있고 무엇이 접혀 있는가.
- 한 줄의 짜임(이름, 값, 등급 표시, 값을 이루는 부분들이 놓인 자리).
- 단추의 이름과 자리, 눌렀을 때 일어나는 일(창이 뜨는지, 그 자리에서 펼쳐지는지, 다른 탭으로 가는지).
- 고르는 창의 짜임: 위쪽 탭, 검색, 거르기, 목록 한 줄, 상세가 뜨는 자리, 아래 단추.
- 빈 상태(무기 없음, 주문 없음, 동료 없음)에서 무엇이 보이는가.
- Pathbuilder에는 있는데 우리에게 없는 것, 우리에게만 있는 것.

특히 자료 없이 맞춘 곳: 정보, 방어, 장비, 주문(주문 목록·슬롯·준비·시전 표시·집중 점수·의식), 동료, 데스크톱 전체 배치, ≡ 메뉴 안의 것들.

이미 알고 있는 남은 차이: 빌드 맨 위에 캐릭터 이름 칸이 없다(이름은 정보 탭에 있다) / 무기 고르는 창에 Custom·PRD가 없다.

### 나. 동작 시험 — 실제로 눌러서

함수를 직접 부르지 말고 화면의 단추를 누른다. 각각 "눌렀다 → 화면에 무엇이 달라졌다"를 확인한다.

- 빌드: 혈통·유산·배경·클래스 고르기와 바꾸기, 능력치 증강, 기술 훈련, 레벨 올리고 내리기, 레벨별 재주 고르기·비우기, 서브클래스·신격처럼 재주나 특성이 묻는 선택.
- 정보: 이름·레벨·XP·영웅 점수, 신격 고르기·지우기, 언어 편집, 메모 저장.
- 방어: HP 깎기·회복·임시 HP, 빈사·부상, 갑옷 변경, 방패 변경·들기, 룬 붙이기·떼기, 여벌 입기·들기·삭제.
- 공격: 무기 추가(구매와 지급), 굴림, 옵션, 룬, 정보, 수납·꺼내기, 삭제, 순서 바꾸기, 행동 보기.
- 장비: 장비 추가의 탭마다 사기·받기, 수량 바꾸기, 배낭 추가와 넣고 빼기, 소지금 고치기, 삭제.
- 기술: 줄을 눌러 뜨는 숙련 정보 창과 굴림, 지식 추가·삭제.
- 주문: 준비 시전자의 칸 채우기·비우기·시전 표시, 자발 시전자의 주문 고르기, 집중 점수, 선천적 주문, 의식 추가·펼치기·삭제.
- 동료: 동료·사역마 추가, 능력 고르기, 삭제.
- 행동: 목록 펼치기, 굴림.
- 공통: 저장 후 새로고침해도 그대로인지, 초기화, 휴대폰 너비에서 창을 닫을 수 있는지, 창이 떠 있을 때 뒤 화면이 눌리지 않는지, 주사위 단추(오른쪽 아래)가 내용을 가리지 않는지.

### 다. 고치기

차이와 고장을 고친다. 순서는 사용자가 실제로 걸려 넘어지는 것(눌러도 안 됨, 넣었는데 안 보임) → 구성·순서 차이 → 문구·간격. 작은 단위로 자주 올린다.

## 8. 코드 지도

빌드 도구 없이 `dev/index.html`이 스크립트를 차례로 읽는 구조다(전역 함수, 약 3만 5천 줄).

| 파일 | 내용 |
|---|---|
| `index.html` | 전체 마크업과 CSS. 탭 `#right-tabs`, 패널 `#panel-about / defense / weapons / equip / skills / spells / pets / actions / growth`, 빌드 `#sidebar`, 공용 창 `#modal-overlay`, 지식 창 `#lore-modal` |
| `cs_save.js` | `switchTab(id, el)`(탭 전환, 좁은 화면 판정 `_isNarrowLayout`), 저장·불러오기(`collectData`/`loadData`), `recalcAll` 뒤에 붙는 다시 그리기 |
| `cs_ui.js` | 탭 내용 그리기: `renderWeapons`·`_renderNaturalStrikes`(무기 카드), `openWeaponBrowse`(무기 고르는 창), `renderArmorCard`·`renderShieldCard`·`renderSpareDefense`(방어), `renderEquip`·`openEquipBrowse(kind)`(장비), `renderSpells`(주문), `renderRituals`·`openRitualPicker`(의식), `renderAboutDeity`·`addLanguage`(정보), 동료·사역마 |
| `cs_modal.js` | 빌드 `renderGrowthPlan`, 고르는 창 `openModal`·`showItemDetail`·`_openChoicePicker`, `openDeityPicker`, `openMemorizeModal`(주문 준비), `renderActions`(행동) |
| `cs_calc.js` | 수치를 화면에 칠하는 부분: `_paintStat`, `_statBreakHtml`(T E M L + 능력/숙련/장비 칸), `buildSkills`, `renderLores` |
| `cs_profinfo.js` | 줄을 누르면 뜨는 숙련 정보 창 |
| `cs_dice.js` | 굴림 |
| `core/pf_doc.js` · `core/pf_core.js` · `core/pf_bridge.js` | 계산 코어. 저장본 → `PFDoc.fromLegacy` → `PFCore.derive` → `PFBridge.current()` → 화면. **Claude 담당, 고치지 않는다** |
| `cs_export.js` · `cs_import.js` | Foundry 내보내기·가져오기. Claude 담당 |
| `changelog.js` | 업데이트 내역(⚙ 안에 보인다) |
| `PLAYER_SHEET_REDESIGN.md` | 재설계 문서(목적, 계산 구조, 검증 결과) |

화면에 수치를 보이려면 계산하지 말고 `PFBridge.current()`가 주는 값을 읽는다. 각 수치는 `{value, rank(0~4), ability, mods:[{type:'ability'|'proficiency'|'item'|…, value, label}]}` 꼴이고 무기는 `PFBridge.strikeFor(w)`다.

**자동 검사가 읽는 것이라 없애거나 이름을 바꾸면 안 되는 요소** (자리를 옮기는 것은 괜찮다. CSS로 숨겨도 DOM에는 있어야 한다):

`.skill-row` 안의 `.prof-rank-badge`·`.skill-name`·`.skill-total`, `#lore-list .skill-row`, `.weapon-stat .stat-val`, `.weapon-stat-dmg`, `.tag`, `#weapons-list .weapon-nat`, `#hp-max`, `#hp-cur`, `#hero-points`, `#f-xp`, `#f-name`, `#f-level`, `sk-prof-*`, `cur-*`, `val-ac`, `val-fort/ref/will/perc/classdc`.

## 9. 확인하고 올리는 절차

검사는 `dev` 폴더에서 돌린다. 파일 서버(8899)가 켜져 있어야 하고, `verifyall.sh`는 끝나면서 그 서버를 끄므로 그 뒤에 다시 켠다. 창 없는 크롬을 쓰며 puppeteer-core가 든 폴더를 `NODE_LIBS`로 가리킨다(기본 `~/dungeonforge/`).

| 명령 | 보는 것 | 걸리는 시간 | v0.354 결과 |
|---|---|---|---|
| `node tools/app_screen_test.mjs --ui` | 화면에 찍힌 수치 ⇔ Foundry, 80개 캐릭터 | 24초 | 4,517/4,517 |
| `node tools/import_test.mjs` | Foundry 캐릭터 가져오기 | 50초 | 654/654 |
| `node tools/choice_test.mjs` | 재주·특성이 묻는 선택의 후보 | 1분 안쪽 | 24/24 |
| `sh tools/verifyall.sh` | 빌드의 고르기 흐름 11가지 | 1~2분 | 11/11 |
| `node tools/core_test.mjs` | 계산 코어(화면만 고쳤으면 안 돌려도 된다) | 1분 안쪽 | 80/80 |
| `node tools/tab_shots.mjs [너비] [높이] [캐릭터] [탭,…]` | 탭마다 화면 그림 + 눈에 보이는 `<select>` 수 + 페이지 오류 | 10초쯤 | — |

화면을 고친 뒤에는 위 넷(앞의 네 줄)이 그대로 통과해야 한다. 숫자가 줄면 요소를 지웠거나 이름을 바꾼 것이다. 이 검사들은 수치와 고르기만 보고 **배치는 보지 못한다.** 배치는 눈으로, 그림으로 확인한다.

올리기:

1. `git pull --rebase origin main` (Claude 쪽이 계산·데이터를 올렸을 수 있다).
2. `changelog.js` 맨 위에 새 판 항목을 넣는다. 플레이어가 읽는 말로, 화면에 보이는 이름으로 쓴다(함수 이름·파일 이름 금지). 형식은 위 항목들을 따른다.
3. `cd dev && node tools/bump_version.mjs 0.355` — 판 번호는 0.001씩 올린다. 이 명령이 모든 `?v=`와 화면의 판 표시를 맞춘다. 손으로 고치지 않는다.
4. 검사 넷을 돌린다.
5. `git add -A && git commit -m "dev v0.355: …" && git push origin main` — 가지를 따로 만들지 않고 `main`에 바로 올린다. dev는 묻지 않고 올려도 된다.
6. `https://pathforge.kr/dev/version.json`이 새 판인지 본다.

**운영 배포는 하지 않는다.** 저장소 뿌리의 파일(= pathforge.kr 운영)은 건드리지 않는다. 운영 반영은 사용자가 따로 승인할 때만, 정해진 절차로 한다.

## 10. 보고

사용자에게는 **한국어로** 보고한다. 사용자가 무엇을 물었을 때, 그 질문은 작업을 시작하라는 말이 아니다 — 답만 한다.

보고에 넣을 것:

- 탭별 대조 표: Pathbuilder / Pathforge / 차이 / 처리(고침·일부러 둠·사용자 결정 필요). 나란히 놓은 그림과 함께. 그림은 사용자의 작업 폴더에 둔다(저장소에 넣지 않는다).
- 눌러 본 흐름과 결과. 안 된 것은 어떻게 하면 다시 나오는지.
- 고친 것과 올린 판 번호, 검사 결과 숫자.
- 수치가 이상한 곳(Claude에게 넘길 것): 캐릭터, 칸, 본 값, 기대한 값.
- 사용자에게 물을 것(6절의 두 가지 포함).

이 문서가 실제와 달라지면 고쳐서 같이 올린다.
