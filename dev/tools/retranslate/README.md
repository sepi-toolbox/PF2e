# 설명문 다시 번역

원문은 저장소의 `_desc_en`. 번역은 원문만 보고 새로 쓴다(기존 한글은 보지 않는다).

1. `node tools/retranslate/prep.mjs <out.txt>`: 원문을 `#_id 이름` 단위로 뽑는다. 묶음을 고르는 조건은 파일 안의 filter를 바꾼다.
2. 번역문을 같은 `#_id` 아래에 쓴다. 한 줄 = 한 문단, `---` = 구분선, `*굵게*`, 링크 `{a:행동}` `{c:상태|값}` `{f:재주}` `{s:주문}` `{e:장비}`(나머지는 apply.mjs의 C 표).
3. `node tools/retranslate/apply.mjs <원문> <번역> feats [--write]`: 링크·숫자를 원문과 대조하고 적용한다.
4. `node tools/terms/unify.mjs`에서 바뀔 곳이 없어야 한다. `tools/pretranslate_apply.mjs`는 옛 용어를 되살리므로 쓰지 않는다.

문체: 존댓말, 「당신은」은 꼭 필요할 때만. expert = 전문가 등급, trained = 숙련. 링크 뒤에는 행동/활동/상태/재주를 붙여 문장을 잇는다.
끝난 묶음은 `done/`에 둔다.
