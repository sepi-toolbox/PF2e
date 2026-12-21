# 정확도 검증 도구 (Foundry 대조)

패스포지가 낸 수치를 Foundry VTT(PF2e 시스템)가 낸 수치와 맞대어 본다. 재설계(`dev/PLAYER_SHEET_REDESIGN.md`)의 기준이다.
규칙서와 Foundry가 다르면 규칙서가 이긴다. 그런 곳은 `../../docs/ACCURACY_BASELINE.md`의 예외 목록에 적는다.

## 평소에 쓰는 것 (Foundry 필요 없음)

| 명령 | 하는 일 |
|---|---|
| `node tools/core_test.mjs` | 새 계산 코어를 정답지 80개와 대조 (dev 폴더에서) |
| `node tools/oracle/baseline.mjs` | 정답지에 든, 표본을 만들 때의 앱 수치를 Foundry 수치와 대조. 재설계 전 기준선(70%)은 처음 정답지(커밋 `4074d9c`)에서 잰 값 |
| `node tools/app_screen_test.mjs [--ui] [--build [--answers] [--adopt]]` | 실제 화면에 찍힌 수치 ⇔ Foundry. `--ui`는 빌더의 선택 칸으로 답한 뒤, `--build`는 빈 화면에서 표본과 같은 재주를 골라 새로 만든 뒤(9분쯤). `--adopt`는 빌더가 고쳐져 저장되는 값이 달라졌을 때, 수치가 모두 맞는 표본의 저장본을 새로 만든 것으로 바꿔 적는다 |
| `node tools/choice_test.mjs` · `node tools/spell_slots_test.mjs` | 재주·특성이 묻는 선택의 후보 · 주문 슬롯 표와 헌신·집중 주문 항목 |

`golden/<id>.json` 한 파일에 든 것: 표본 설정(`cfg`), 고른 재주(`picked`), 옛 저장 형식(`save`), Pathbuilder 내보내기(`build`),
만들 때의 앱 수치(`app`), Foundry 결과(`foundry.stats/items/choices/prompts`).

## 정답지를 다시 만들 때 (Foundry 필요)

표본을 바꾸거나 PF2e 시스템을 올렸을 때만 한다. 마지막으로 뽑은 때: 2026-12-21, 앱 v0.336, PF2e 8.7.1 (80개, 표본 532초 + Foundry 329초). 작업 폴더는 `ORACLE_WORK`(기본 `$TMPDIR/pf-oracle`), puppeteer-core가 든 폴더는 `NODE_LIBS`.

1. `zsh serve.zsh` — dev를 8899로 서빙.
2. `node corpus.mjs [레벨목록] [클래스]` — 지금 앱에서 표본 캐릭터를 자동으로 만들어 `corpus/`에 저장 (`ab.js`가 화면 안에서 만든다).
3. Foundry 복사본 띄우기 — `foundry/`의 `up.zsh`·`serve.sh`·`pre.cjs`를 복사본 데이터 폴더(`srv/`) 옆에 두고 `zsh up.zsh`.
   복사본에는 PF2e 시스템과 Pathmuncher만 켠 월드가 있어야 하고, 월드 이름을 `world` 파일에 적는다. **쓰는 중인 Foundry와 월드는 건드리지 않는다.**
4. `node oracle_batch.mjs 560` — 표본을 Pathmuncher로 넣고 Foundry 수치를 `oracle/`에 저장. 빌드가 답하지 못한 선택 창은 첫 항목으로 답하고 기록한다.
5. `zsh down.zsh` — 바로 끈다 (켜 두면 발열).
6. `node make_golden.mjs` — `corpus/` + `oracle/` → `golden/`.

## 표본

16개 클래스 × 레벨 1·5·10·15·20 = 80개. 클래스마다 혈통·배경·장비를 다르게 잡았다(`corpus.mjs`의 표).
재주는 조건 없이 늘 적용되는 효과가 있는 것을 우선 고르므로, 흔한 빌드보다 자동화 효과가 많이 걸린다.

## 주문 슬롯은 따로 본다

하루 주문 슬롯 수는 Foundry가 계산하지 않고 내보낸 값을 그대로 받는다. 그래서 위 대조로는 슬롯 표가 틀려도 드러나지 않는다(소서러·오라클이 2→3개로 잘못 잡혀 있던 것이 v0.335까지 남은 이유).
슬롯 표는 `tools/derive/build_spell_slots.mjs`가 클래스 주문 시전 특성 본문에서 만들고, `node tools/spell_slots_test.mjs`가 규칙서 표에서 손으로 옮긴 칸과 맞춰 본다.
주문 시전 헌신의 슬롯과 능력치, 재주가 주는 집중 주문·선천 주문도 표본에 없으므로(표본은 자동화 효과가 걸린 재주를 우선 고른다) 같은 시험이 표본의 재주 자리를 바꿔 끼워 가며 본다.


## 내보내기 항목을 Foundry에 가져와 보기

표본에 없는 내보내기 항목(다른 재주의 선택으로 고른 재주, 선천 주문, 이름이 같은 클래스 특성이 있는 재주, 제조법·보관 용기·사역마, 재주가 아닌 선택의 답, 주문 시전 헌신, 기 주문의 전통)은 따로 본다.

1. `node export_cases.mjs` — 표본을 조금 바꾼 캐릭터(파일 안의 `CASES`, 지금 14개)의 내보내기 파일과 앱에서 한 답(`.expect`)을 `<작업 폴더>/export_cases/`에 만든다(앱 파일 서버 필요).
2. 시험 서버를 켜고 `node import_check.mjs` — 한 번 로그인으로 모두 가져와 재주(누가 줬는지)·선택의 답(앱의 답과 같으면 ✓, 다르면 ✗, Foundry에 그 선택이 없으면 –)·시전 항목과 주문·제조법·용기·사역마를 찍고, 만든 캐릭터는 지운다. 끝나면 바로 끈다. 한 캐릭터에 3초쯤 걸린다.

마지막으로 돌린 때: 2026-12-21, 앱 v0.347 (14개, 모두 가져와짐. 결과 표는 `dev/PLAYER_SHEET_REDESIGN.md`의 「Foundry 가져오기 확인」).
