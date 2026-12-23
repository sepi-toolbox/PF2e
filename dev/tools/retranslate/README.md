# 설명문 다시 번역

원문은 저장소의 `_desc_en`. 번역은 원문만 보고 새로 쓴다(기존 한글은 보지 않는다). 대상은 보유 룰북 6권(PC, PC2, GM Core, Monster Core 1·2, NPC Core). 2026-12-23에 재주·행동·상태·주문·유산·배경·혈통·클래스·장비·효과·몬스터용 행동을 한 바퀴 끝냈다.

1. `node tools/retranslate/prep.mjs <cat> <out.txt> --max N`: 아직 안 한 원문을 `#_id 이름` 단위로 뽑는다.
2. 번역문을 같은 `#_id` 아래에 쓴다. 한 줄 = 한 문단, `---` = 구분선, `*굵게*`, 링크 `{a:행동}` `{c:상태|값}` `{f:재주}` `{s:주문}` `{e:장비}`(나머지는 apply.mjs의 C 표). `#_id 새이름`이면 한글 이름도 바뀐다.
3. `node tools/retranslate/apply.mjs <cat> <번역.txt> [--write]`: 링크·숫자를 원문과 대조하고 적용한다.
4. `node tools/retranslate/sync_names.mjs` → `python3 tools/retranslate/sync_refs.py`: 파생 데이터와 본문 속 이름을 맞춘다.
5. `node tools/terms/unify.mjs`에서 바뀔 곳이 없어야 한다(`feats/bloodline-angelic` 한 곳은 그대로 둔다). `tools/pretranslate_apply.mjs`는 옛 용어를 되살리므로 쓰지 않는다.

저장소 밖의 글:
- `apply_localize.py`: 몬스터 공통 능력 설명(`data/derived/localize.ko.json`)
- `apply_labels.py`: 선택 창·규칙 문구(`data/derived/rule_labels.json`). 화면에 안 나오는 굴림 메모와 아이템 덧붙임 글(약 370개)은 옛 번역 그대로다.
- `sync_bloodmagic.py`: 혈통 마법 글
- `build_localize.mjs`, `build_bloodlines.mjs`, `build_familiars.mjs`를 다시 돌리면 옛 번역이 돌아오므로 위 도구도 다시 돌린다.

`batch/`는 비슷한 문장이 많은 장비(eqg·ex·eg)와 효과·몬스터용 행동(fxg·fxtm·fxapply)을 틀로 묶어 한 번에 옮길 때 쓴 도구다. 작업 폴더는 `/tmp/pf-retranslate`(직접 만든다).

용어 결정(2026-12-23)은 `node tools/terms/terms_0403.mjs --write`로 다시 적용할 수 있다. 데이터를 새로 만들면 이것도 돌린다.

문체: 존댓말, 「당신은」은 꼭 필요할 때만. 턴(차례 X), expert = 전문가 등급, trained = 숙련. 링크 뒤에는 행동/활동/상태/재주를 붙여 문장을 잇는다. 괄호 영어 원어는 쓰지 않는다. 이름을 바꿀 때는 `docs/용어집.md`의 「확정 용어」·「그대로 둔 용어」를 먼저 본다.
끝난 묶음은 `done/`에 둔다.
