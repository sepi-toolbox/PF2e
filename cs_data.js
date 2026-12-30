// ═══════════════════════════════════════════════
//  DATA — from Player Core Korean translation
// ═══════════════════════════════════════════════

// 혈통 영문→한글 매핑 (양자 혈통/선행 조건 등에서 공용)
const ANCESTRY_NAME_MAP = {
  "dwarf": "드워프",
  "elf": "엘프",
  "gnome": "노움",
  "goblin": "고블린",
  "halfling": "하플링",
  "human": "인간",
  "leshy": "레시",
  "orc": "오크"
};

// 클래스(CLASSES) 카탈로그는 FVTT 단일 소스로 이관(PF2eClass, 27종). 숙련진행=CLASS_PROF_EXT 큐레이션.

// 클래스 서브클래스 DB
const SUBCLASS_DB = []; // 서브클래스 = DataManager 단일소스(data/derived/subclasses.json). 런타임=PF2eClass.loadSubclasses()가 채움(구 큐레이션 하드코딩 폐기, v0.157). 큐레이션 원본=subclasses_curated.json.

// ═══════════════════════════════════════════════
//  VISION ENUM (v526~ array, v527~ 시트화)
//  array 형식: id별 한글/영문 라벨 + rank — Excel 시트로 export 가능
//  HERITAGE_DB.vision='upgrade'는 매직 값 (혈통 시야를 한 단계 상승) — enum 외 별도 처리
// ═══════════════════════════════════════════════
const VISION_DEFS = [
  { "id": "none",                "name_ko": "없음",        "name_en": "",                    "rank": 0, "desc": "" },
  { "id": "low-light",           "name_ko": "저조도 시야",   "name_en": "Low-Light Vision",    "rank": 1, "desc": "어두운 빛 속에서도 밝은 빛에서처럼 볼 수 있어, 어두운 빛으로 인한 가려짐(은폐) 상태를 무시합니다." },
  { "id": "darkvision",          "name_ko": "암시야",      "name_en": "Darkvision",          "rank": 2, "desc": "어둠과 어두운 빛 속에서도 밝은 빛에서처럼 잘 볼 수 있지만, 어둠 속에서 보는 모든 것은 흑백으로만 보입니다. 마법적 어둠 속의 일부 대상은 여전히 가려져 보일 수 있습니다." },
  { "id": "greater-darkvision",  "name_ko": "상급 암시야", "name_en": "Greater Darkvision",  "rank": 3, "desc": "암시야와 같지만, 마법으로 만들어진 어둠조차 꿰뚫어 볼 수 있습니다. 마법적 어둠 속에서도 대상이 가려지지 않습니다." }
];
// 코드 호환을 위한 매핑 (VISION_DEFS에서 자동 빌드)
const VISION_TYPES = VISION_DEFS.map(v => v.id);
const VISION_KO = Object.fromEntries(VISION_DEFS.map(v => [v.id, v.name_ko]));
const VISION_EN = Object.fromEntries(VISION_DEFS.map(v => [v.id, v.name_en]));
const VISION_RANK = Object.fromEntries(VISION_DEFS.map(v => [v.id, v.rank]));

// ═══════════════════════════════════════════════
//  LANGUAGE DATABASE
// ═══════════════════════════════════════════════
// v526~: 객체 배열 (id/name_ko/name_en). id는 외래 참조용, name_ko는 표시용
const LANGUAGES = [
  { "id": "common",      "name_ko": "공통어",      "name_en": "Common", "category": "common" },
  { "id": "dwarven",     "name_ko": "드워프어",    "name_en": "Dwarven", "category": "common" },
  { "id": "elven",       "name_ko": "엘프어",      "name_en": "Elven", "category": "common" },
  { "id": "gnomish",     "name_ko": "노움어",      "name_en": "Gnomish", "category": "common" },
  { "id": "goblin",      "name_ko": "고블린어",    "name_en": "Goblin", "category": "common" },
  { "id": "halfling",    "name_ko": "하플링어",    "name_en": "Halfling", "category": "common" },
  { "id": "orcish",      "name_ko": "오크어",      "name_en": "Orcish", "category": "common" },
  { "id": "fey",         "name_ko": "실반어",      "name_en": "Fey", "category": "uncommon" },
  { "id": "draconic",    "name_ko": "용어",        "name_en": "Draconic", "category": "uncommon" },
  { "id": "empyrean",    "name_ko": "천상어",      "name_en": "Empyrean", "category": "uncommon" },
  { "id": "chthonian",   "name_ko": "심연어",      "name_en": "Chthonian", "category": "uncommon" },
  { "id": "diabolic",    "name_ko": "지옥어",      "name_en": "Diabolic", "category": "uncommon" },
  { "id": "necril",      "name_ko": "네크릴어",    "name_en": "Necril", "category": "uncommon" },
  { "id": "thalassic",   "name_ko": "수생어",      "name_en": "Thalassic", "category": "uncommon" },
  { "id": "petran",      "name_ko": "대지어", "old_ko": "지하공통어",  "name_en": "Petran", "category": "uncommon" },
  { "id": "sussuran",    "name_ko": "아우란어",    "name_en": "Sussuran", "category": "uncommon" },
  { "id": "pyric",       "name_ko": "이그난어",    "name_en": "Pyric", "category": "uncommon" },
  { "id": "ortholo",     "name_ko": "오르솔로어", "old_ko": "테란어",      "name_en": "Ortholo", "category": "uncommon" },
  { "id": "alkenstani",  "name_ko": "알켄스타어", "old_ko": "알케나즈어",  "name_en": "Alkenstani", "category": "rare" },
  { "id": "andoran",     "name_ko": "안도란어",    "name_en": "Andoran", "category": "rare" },
  { "id": "bantu",       "name_ko": "반투어",      "name_en": "Bantu", "category": "rare" },
  { "id": "saurian",     "name_ko": "사우리안어",  "name_en": "Saurian", "category": "rare" },
  { "id": "celestial",   "name_ko": "셀레스티아어","name_en": "Celestial", "category": "rare" },
  { "id": "sakvroth",    "name_ko": "삭브로스어", "old_ko": "사크리어",    "name_en": "Sakvroth", "category": "rare" },
  { "id": "osiriani",    "name_ko": "오시리안어",  "name_en": "Osiriani", "category": "rare" },
  { "id": "jotun",       "name_ko": "요툰어", "old_ko": "요티아어",    "name_en": "Jotun", "category": "rare" },
  { "id": "kelish",      "name_ko": "켈리시어",    "name_en": "Kelish", "category": "rare" },
  { "id": "varisian",    "name_ko": "바리시아어", "old_ko": "바알간어",    "name_en": "Varisian", "category": "rare" },
  { "id": "taldane",     "name_ko": "탈다네어",    "name_en": "Taldane", "category": "rare" },
  { "id": "shoanti",     "name_ko": "쇼안티어",    "name_en": "Shoanti", "category": "rare" },
  { "id": "garundi",     "name_ko": "가룬디어",    "name_en": "Garundi", "category": "rare" },
  { "id": "minkaian",    "name_ko": "민카이어",    "name_en": "Minkaian", "category": "rare" },
  { "id": "demonic",     "name_ko": "데모닉어",    "name_en": "Demonic", "category": "rare" },
  { "id": "protean",     "name_ko": "프로테안어",  "name_en": "Protean", "category": "rare" }
];

// 혈통(ANCESTRIES)·배경(BACKGROUNDS)·유산(HERITAGE_DB) 카탈로그는 FVTT 단일 소스로 이관
// (PF2eAnc/PF2eBg 어댑터). 기계효과는 effects_db, 선행조건은 prereqs_db 참조.

// v526~: array 형식 [{id, name_ko, name_en, desc}]. id는 외래 참조용, name_en는 사용자가 추후 채움
const TRAIT_DB = [
  {
    "id": "finesse",
    "name_ko": "기교",
    "name_en": "finesse",
    "type": "weapon",
    "desc": "이 근접 무기로 하는 명중 굴림에 근력 수정치 대신 민첩 수정치를 쓸 수 있습니다. 피해를 계산할 때는 그대로 근력 수정치를 씁니다."
  },
  {
    "id": "trip",
    "name_ko": "넘어뜨리기",
    "name_en": "trip",
    "type": "weapon",
    "desc": "빈손이 없어도 이 무기로 운동 기술을 써서 넘어뜨리기를 할 수 있습니다. 이때 무기의 도달 거리를 쓰고(당신의 것과 다르다면), 무기의 명중 굴림 아이템 보너스가 있으면 운동 판정에 아이템 보너스로 더합니다. 이 무기로 넘어뜨리는 판정에 대실패하면, 무기를 떨어뜨리고 대실패 대신 실패의 효과를 받을 수 있습니다."
  },
  {
    "id": "unarmed",
    "name_ko": "비무장",
    "name_en": "unarmed",
    "type": "weapon",
    "desc": "비무장 공격은 만든 무기가 아니라 몸으로 하는 공격입니다. 비무장 공격은 무기가 아니지만, 무기 집단을 따질 때는 무기와 함께 분류하며 무기 특성이 있을 수 있습니다. 몸의 일부이므로 무장 해제당하지 않습니다. 손을 차지하지도 않지만, 주먹처럼 무언가를 쥘 수 있는 신체 부위는 빈손 무기와 같은 규칙을 따릅니다."
  },
  {
    "id": "automatic",
    "name_ko": "연사",
    "name_en": "automatic",
    "type": "weapon",
    "desc": "이 무기는 평범한 타격 말고도 자동 사격 행동으로 쏠 수 있습니다."
  },
  {
    "id": "attack",
    "name_ko": "공격",
    "name_en": "attack",
    "type": "mechanic",
    "desc": "이 특성이 있는 능력은 공격입니다. 자기 턴에 첫 공격 뒤로 하는 공격마다 다중 공격 페널티를 받습니다."
  },
  {
    "id": "fadrim",
    "name_ko": "파드림",
    "name_en": "fadrim",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 파드림 다재다능한 유산을 지녔습니다. 파드림은 첫 번째 세계의 마법에 영향을 받아 페이 같은 겉모습이나 마법을 지닙니다. 이 특성이 있는 능력은 파드림만 쓰거나 고를 수 있습니다."
  },
  {
    "id": "faun",
    "name_ko": "파운",
    "name_en": "faun",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 파운 혈통입니다. 파운은 예술과 변덕을 좇는, 놀기 좋아하는 염소 같은 사람들입니다. 보통 저조도 시야가 있습니다. 이 특성이 있는 능력은 파운만 쓰거나 고를 수 있습니다."
  },
  {
    "id": "impossible",
    "name_ko": "불가능",
    "name_en": "impossible",
    "type": "mechanic",
    "desc": "모든 불가능 주문에는 불가능 특성이 있습니다. 이 특성은 크리처의 일생에 단 한 번만 시전할 수 있는 주문임을 나타냅니다. 불가능 특성이 있는 주문을 시전한 크리처는 다시는 불가능 특성이 있는 어떤 주문도 시전할 수 없습니다. 주문을 시전하고 한 시간이 지나면 시전자는 그 주문의 ‘망각의 낙인’ 항목에 적힌 결과를 겪기 시작합니다. 그 항목에는 낙인의 효과를 치유하는 방법도 실려 있습니다. 이 특성이 있는 주문은 상쇄하기도 더 어렵습니다. 이 주문에 대한 상쇄 판정은 굴린 것보다 성공 등급이 한 단계 낮은 결과가 되며, 주문을 자동으로 상쇄하는 효과는 실패합니다. 불가능 주문에는 주문변형 효과를 적용할 수 없습니다."
  },
  {
    "id": "integrated-1d6-s",
    "name_ko": "일체형 1d6 참격",
    "name_en": "integrated-1d6-s",
    "type": "mechanic",
    "desc": ""
  },
  {
    "id": "integrated-1d6-s-versatile-p",
    "name_ko": "일체형 1d6 참격 (다용도 관통)",
    "name_en": "integrated-1d6-s-versatile-p",
    "type": "mechanic",
    "desc": ""
  },
  {
    "id": "invocation",
    "name_ko": "기원",
    "name_en": "invocation",
    "type": "mechanic",
    "desc": "발동 행동을 쓰면 룬스미스는 룬의 진명을 불러 룬에 힘을 불어넣습니다. 또렷하고 힘찬 목소리로 말할 수 있어야 하며, 다른 능력으로 바뀌지 않는 한 대상 룬에서 30피트 이내에 있어야 합니다. 이런 행동에는 룬의 발동 효과를 일으킨 뒤 룬이 사라지게 하는 룬 발동 행동이 포함됩니다. 룬 발동은 보통 룬 두 개를 발동하지만, 룬 발동을 포함하는 다른 능력은 그 수나 발동할 수 있는 룬을 바꾸기도 합니다."
  },
  {
    "id": "move",
    "name_ko": "이동",
    "name_en": "move",
    "type": "mechanic",
    "desc": "이 특성이 있는 행동은 한 칸에서 다른 칸으로 움직이는 일을 수반합니다."
  },
  {
    "id": "manipulate",
    "name_ko": "조작",
    "name_en": "manipulate",
    "type": "mechanic",
    "desc": "이 특성이 있는 행동을 하려면 물건을 손으로 다루거나 몸짓을 해야 합니다. 알맞은 신체 부위가 없는 크리처는 이 특성이 있는 행동을 할 수 없습니다. 조작 행동은 흔히 반응을 유발합니다."
  },
  {
    "id": "concentrate",
    "name_ko": "집중",
    "name_en": "concentrate",
    "type": "mechanic",
    "desc": "이 특성이 있는 행동을 하려면 어느 정도 정신을 집중하고 다잡아야 합니다."
  },
  {
    "id": "auditory",
    "name_ko": "청각",
    "name_en": "auditory",
    "type": "mechanic",
    "desc": "청각 행동과 효과는 소리에 기댑니다. 청각 특성이 있는 행동은 말을 하거나 필요한 소리를 낼 수 있어야만 제대로 할 수 있습니다. 청각 특성이 있는 주문이나 효과는 대상이 들을 수 있을 때만 효과가 있습니다. 이는 GM이 판단하기에 효과 가운데 소리에 기대는 부분에만 해당합니다. 소리를 내기만 하면 듣지 못하는 대상에게도 통하는 음파 효과와는 다릅니다."
  },
  {
    "id": "necromancer",
    "name_ko": "네크로맨서",
    "name_en": "necromancer",
    "type": "mechanic",
    "desc": "이는 네크로맨서 클래스의 능력을 나타냅니다."
  },
  {
    "id": "runesmith",
    "name_ko": "룬스미스",
    "name_en": "runesmith",
    "type": "mechanic",
    "desc": "이는 룬스미스 클래스의 능력을 나타냅니다."
  },
  {
    "id": "secret",
    "name_ko": "비밀",
    "name_en": "secret",
    "type": "mechanic",
    "desc": "이 능력의 판정은 GM이 비밀리에 굴립니다."
  },
  {
    "id": "shroud",
    "name_ko": "수의",
    "name_en": "shroud",
    "type": "mechanic",
    "desc": "음산한 무늬가 새겨진 수의는 착용자가 죽음의 순간에 자신에게 일어날 일을 조금이나마 정하게 해 줍니다.\n수의에 투자할 때 당신은 마음속으로 죽음을 준비하고 가장 가까운 사람을 정합니다. 이름을 대거나 관계(부모, 맏이, 배우자의 형제자매 등)를 정확히 설명해 지성체 하나를 고릅니다. 수의를 착용하는 동안 그 사람은 다른 차원에 있더라도 당신의 빈사 상태 수치와 당신이 살았는지 죽었는지를 압니다. 가장 가까운 사람은 매일 준비를 할 때 바꿀 수 있습니다."
  },
  {
    "id": "skirmish",
    "name_ko": "유격",
    "name_en": "skirmish",
    "type": "mechanic",
    "desc": "유격 조우에서만 쓸 수 있는 능력을 나타내는 특성입니다."
  },
  {
    "id": "stance",
    "name_ko": "자세",
    "name_en": "stance",
    "type": "mechanic",
    "desc": "자세는 전투에서 취하는 전반적인 전략으로, 자세 특성이 있는 행동을 써서 들어가 한동안 유지합니다. 자세는 쓰러지거나, 요구 사항이 있다면 그것을 어기거나, 조우가 끝나거나, 새 자세에 들어갈 때까지 이어집니다. 자세 특성이 있는 행동을 쓴 뒤 1라운드 동안은 다른 자세 행동을 쓸 수 없습니다. 자세는 조우 모드에서만 들어가거나 유지할 수 있습니다."
  },
  {
    "id": "open",
    "name_ko": "개방",
    "name_en": "open",
    "type": "mechanic",
    "desc": "이 특성이 있는 행동은 이번 턴에 아직 공격 특성이나 개방 특성이 있는 행동을 쓰지 않았을 때만 쓸 수 있습니다."
  },
  {
    "id": "cantrip",
    "name_ko": "캔트립",
    "name_en": "cantrip",
    "type": "mechanic",
    "desc": "마음껏 시전할 수 있는 주문으로, 자동으로 레벨의 절반(올림) 랭크로 고양됩니다."
  },
  {
    "id": "ritual",
    "name_ko": "의식",
    "name_en": "ritual",
    "type": "mechanic",
    "desc": "의식은 주문 슬롯을 쓰지 않고 오랜 시간을 들여 치르는 주문입니다. 주 시전자와 보조 시전자가 정해진 기술 판정을 하며, 보통 값진 재료가 듭니다."
  },
  {
    "id": "summon",
    "name_ko": "소환",
    "name_en": "summon",
    "type": "mechanic",
    "desc": "소환 특성이 있는 주문은 크리처를 불러냅니다. 대개 특정 특성이 있는 크리처이며, 이런 크리처는 ‘몬스터 코어’ 같은 책에 나옵니다. 따로 적혀 있지 않으면 불러내는 크리처는 일반 희귀도여야 하고, 소환 특성을 얻으며, 사거리 안에서 그 크리처가 들어갈 만큼 넓은 빈 공간에 나타나야 합니다. 소환할 수 있는 크리처의 최고 레벨은 주문의 랭크에 따라 정해지며, 원한다면 그보다 낮은 레벨의 크리처를 소환해도 됩니다. 이 규칙은 소환 특성이 있는 주문에만 적용됩니다. 물건이나 존재를 불러내지만 이 특성이 없는 주문은 그 주문의 설명대로 작동합니다."
  },
  {
    "id": "minion",
    "name_ko": "하수인",
    "name_en": "minion",
    "type": "mechanic",
    "desc": "하수인은 다른 크리처를 직접 섬기는 크리처입니다. 하수인은 전투에서 당신의 턴에, 당신이 행동을 들여 명령을 내릴 때 턴마다 한 번 행동합니다. 동물 동료라면 동물 명령을 쓰고, 소환된 하수인처럼 주문이나 마법 아이템의 효과인 하수인이라면 그 효과를 유지합니다. 따로 정해져 있지 않으면 청각 특성과 집중 특성이 있는 1행동으로 말로 명령합니다. 명령을 받지 못한 하수인은 자신을 지키거나 뻔한 위험을 피하는 것 말고는 행동을 쓰지 않습니다. 오래(보통 1분) 내버려 두면 무지성 하수인은 대개 움직이지 않고, 동물은 본능을 따르며, 지성이 있는 하수인은 제 뜻대로 행동합니다. 하수인은 최대 넷까지 거느릴 수 있습니다.\n하수인은 턴마다 2행동만 쓰고 반응은 쓰지 못하지만, 둔화나 가속 같은 상태나 능력으로 반응을 얻기도 합니다. 하수인의 행동 수가 달라지는 것은 그 라운드의 행동을 얻을 때 적용됩니다. 하수인은 다른 크리처를 조종할 수 없습니다."
  },
  {
    "id": "incapacitation",
    "name_ko": "무력화",
    "name_en": "incapacitation",
    "type": "mechanic",
    "desc": "이 특성이 있는 능력은 상대를 싸움에서 완전히 빼 버리거나 죽일 수도 있으며, 더 강한 상대에게는 잘 통하지 않습니다. 주문에 무력화 특성이 있다면, 레벨이 주문 랭크의 두 배보다 높은 크리처는 무력화를 피하려고 굴린 판정의 결과가 한 단계 좋아지고, 시전자가 그 크리처를 무력화하려고 굴린 판정의 결과는 한 단계 나빠집니다. 그 밖의 효과에 무력화 특성이 있다면, 효과를 일으킨 아이템, 크리처, 위험 요소보다 레벨이 높은 크리처가 같은 이점을 얻습니다."
  },
  {
    "id": "fortune",
    "name_ko": "행운",
    "name_en": "fortune",
    "type": "mechanic",
    "desc": "행운 효과는 주사위 굴림을 유리하게 바꿉니다. 한 번의 굴림에는 행운 효과를 하나만 적용할 수 있으며, 여럿이 해당하면 어느 것을 쓸지 골라야 합니다. 같은 굴림에 행운 효과와 불운 효과가 함께 적용되면 서로 지워져 평소대로 굴립니다."
  },
  {
    "id": "death",
    "name_ko": "죽음",
    "name_en": "death",
    "type": "mechanic",
    "desc": "죽음 특성이 있는 효과로 HP가 0이 되면 즉시 죽습니다. 어떤 죽음 효과는 HP를 0으로 만들지 않고도 죽음에 가까워지게 하거나 곧바로 죽입니다."
  },
  {
    "id": "mental",
    "name_ko": "정신",
    "name_en": "mental",
    "type": "mechanic",
    "desc": "정신 효과는 대상의 정신을 바꿀 수 있습니다. 물체나 무지성 크리처에게는 효과가 없습니다."
  },
  {
    "id": "emotion",
    "name_ko": "감정",
    "name_en": "emotion",
    "type": "mechanic",
    "desc": "이 효과는 크리처의 감정을 바꿉니다. 이 특성이 있는 효과에는 언제나 정신 특성도 있습니다. 특별한 훈련을 받았거나 기계와 인공 지능을 지닌 크리처는 감정 효과에 면역입니다."
  },
  {
    "id": "fear",
    "name_ko": "공포",
    "name_en": "fear",
    "type": "mechanic",
    "desc": "공포 효과는 두려움을 불러일으킵니다. 이 특성이 있는 효과에는 언제나 정신 특성과 감정 특성도 있습니다."
  },
  {
    "id": "illusion",
    "name_ko": "환영",
    "name_en": "illusion",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과와 마법 아이템은 거짓 감각 자극을 다룹니다."
  },
  {
    "id": "detection",
    "name_ko": "탐지",
    "name_en": "detection",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 사람이나 물체, 오라가 있는지 또는 어디에 있는지 알아내려 합니다."
  },
  {
    "id": "prediction",
    "name_ko": "예측",
    "name_en": "prediction",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 가까운 미래에 일어날 법한 일을 알아냅니다."
  },
  {
    "id": "healing",
    "name_ko": "치유",
    "name_en": "healing",
    "type": "mechanic",
    "desc": "치유 효과는 크리처의 몸을 회복시킵니다. 보통 HP를 회복시키지만, 질병이나 다른 해로운 효과를 없애기도 합니다."
  },
  {
    "id": "thrall",
    "name_ko": "권속",
    "name_en": "thrall",
    "type": "mechanic",
    "desc": "네크로맨서가 만들 수 있는 무지성 언데드를 노예라고 합니다. 노예를 만드는 주문이나 능력에는 노예 특성이 있습니다."
  },
  {
    "id": "vitality",
    "name_ko": "활력",
    "name_en": "vitality",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 창조의 대장간에서 온 에너지로 살아 있는 크리처를 치유하거나, 언데드에게 활력 피해를 주거나, 활력 에너지를 다룹니다."
  },
  {
    "id": "void",
    "name_ko": "공허",
    "name_en": "void",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 공허 에너지로 언데드 크리처를 치유하거나, 살아 있는 크리처에게 공허 피해를 주거나, 공허 에너지를 다룹니다."
  },
  {
    "id": "light",
    "name_ko": "빛",
    "name_en": "light",
    "type": "mechanic",
    "desc": "빛 효과는 범위 안의 비마법적 어둠을 물리치고, 마법적 어둠을 상쇄할 수 있습니다. 어둠을 상쇄하려면 보통 빛 마법으로 그 어둠 마법을 직접 대상으로 삼아야 하지만, 자동으로 어둠의 상쇄를 시도하는 빛 주문도 있습니다."
  },
  {
    "id": "darkness",
    "name_ko": "어둠",
    "name_en": "darkness",
    "type": "mechanic",
    "desc": "어둠 효과는 범위 안의 비마법적 빛을 끄고, 더 약한 마법적 빛을 상쇄할 수 있습니다. 빛을 상쇄하려면 보통 어둠 마법으로 그 빛 마법을 직접 대상으로 삼아야 하지만, 자동으로 빛의 상쇄를 시도하는 어둠 주문도 있습니다."
  },
  {
    "id": "sonic",
    "name_ko": "음파",
    "name_en": "sonic",
    "type": "mechanic",
    "desc": "음파 특성이 있는 효과는 소리를 내야만 작동하므로, 침묵 구역이나 진공에서는 효과가 없습니다. 대상이 들을 수 있어야만 통하는 청각 주문과는 다릅니다. 음파 효과는 음파 피해를 줄 수 있습니다."
  },
  {
    "id": "earth",
    "name_ko": "대지",
    "name_en": "earth",
    "type": "mechanic",
    "desc": "대지 특성이 있는 효과는 대지를 다루거나 만들어 냅니다. 대지를 다루는 효과는 대지가 없는 곳에서는 효과가 없습니다. 이 특성이 있는 크리처는 주로 대지로 이루어져 있거나 마법적인 대지와 이어져 있습니다."
  },
  {
    "id": "air",
    "name_ko": "공기",
    "name_en": "air",
    "type": "mechanic",
    "desc": "공기 특성이 있는 효과는 공기를 다루거나 만들어 냅니다. 공기를 다루는 효과는 진공이나 공기가 없는 곳에서는 효과가 없습니다. 이 특성이 있는 크리처는 주로 공기로 이루어져 있거나 마법적인 공기와 이어져 있습니다."
  },
  {
    "id": "water",
    "name_ko": "물",
    "name_en": "water",
    "type": "mechanic",
    "desc": "물 특성이 있는 효과는 물을 다루거나 만들어 냅니다. 물을 다루는 효과는 물이 없는 곳에서는 효과가 없습니다. 이 특성이 있는 크리처는 주로 물로 이루어져 있거나 마법적인 물과 이어져 있습니다."
  },
  {
    "id": "poison",
    "name_ko": "독",
    "name_en": "poison",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 독을 옮기거나 독 피해를 줍니다. 이 특성이 있는 아이템은 독성이 있으며 고통을 일으킬 수 있습니다."
  },
  {
    "id": "disease",
    "name_ko": "질병",
    "name_en": "disease",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 하나 이상의 질병을 옮깁니다. 질병은 보통 고통입니다."
  },
  {
    "id": "curse",
    "name_ko": "저주",
    "name_en": "curse",
    "type": "mechanic",
    "desc": "저주는 크리처에게 오래가는 고통을 거는 효과입니다. 저주는 언제나 마법적이며, 대개 주문이나 함정에서 나옵니다. 이 특성이 있는 효과는 저주를 명시해 대상으로 삼는 효과로만 없앨 수 있습니다."
  },
  {
    "id": "contact",
    "name_ko": "접촉",
    "name_en": "contact",
    "type": "mechanic",
    "desc": "접촉 독은 물건에 바르거나 살아 있는 크리처의 피부에 직접 발라 활성화합니다. 독을 바른 물건을 처음 만진 크리처는 독에 대한 내성 굴림을 해야 하고, 피부에 직접 발랐다면 닿는 즉시 내성 굴림을 해야 합니다. 접촉 독은 자신이 중독되지 않고 전달하기가 어려워, 무기 공격으로는 크리처에게 묻힐 수 없습니다. 접촉 독의 잠복 시간은 보통 1분입니다."
  },
  {
    "id": "injury",
    "name_ko": "상처",
    "name_en": "injury",
    "type": "mechanic",
    "desc": "부상 독은 무기나 탄약에 발라 활성화하며, 독을 바른 물건으로 한 첫 타격의 대상에게 작용합니다. 그 타격이 성공해 관통 피해나 참격 피해를 주면 대상은 독에 대한 내성 굴림을 해야 합니다. 타격이 실패하면 대상은 영향을 받지 않지만 독은 무기에 남아 다시 시도할 수 있습니다. 대실패하거나 다른 이유로 타격이 관통 피해나 참격 피해를 주지 못하면, 독은 소모되고 대상은 영향을 받지 않습니다."
  },
  {
    "id": "bleed",
    "name_ko": "출혈",
    "name_en": "bleed",
    "type": "mechanic",
    "desc": "출혈 피해는 지속 피해의 한 종류로, 피가 흐르는 살아 있는 크리처에게만 통합니다. 턴이 끝날 때마다 피해를 받고, DC 15 단순 판정에 성공하면 멎습니다. HP를 끝까지 회복하거나 치유 효과를 받아도 멎습니다."
  },
  {
    "id": "precision",
    "name_ko": "정밀",
    "name_en": "precision",
    "type": "mechanic",
    "desc": "정밀 피해는 급소를 노려 공격의 피해를 늘립니다. 따로 유형이 있는 피해가 아니라 그 공격의 피해에 더해지며, 정밀 피해에 면역인 크리처에게는 통하지 않습니다."
  },
  {
    "id": "consecration",
    "name_ko": "봉헌",
    "name_en": "consecration",
    "type": "mechanic",
    "desc": "봉헌 주문은 한 구역을 오랫동안 강화합니다. 한 구역에는 봉헌 효과가 한 번에 하나만 있을 수 있습니다. 겹치는 곳에서는 새 효과가 기존 효과의 상쇄를 시도합니다."
  },
  {
    "id": "general",
    "name_ko": "일반",
    "name_en": "general",
    "type": "mechanic",
    "desc": "혈통과 클래스에 상관없이, 선행 조건만 갖추면 어떤 캐릭터든 고를 수 있는 재주입니다. 클래스가 일반 재주를 줄 때 이 특성이 있는 재주를 고를 수 있습니다."
  },
  {
    "id": "dedication",
    "name_ko": "헌신",
    "name_en": "dedication",
    "type": "mechanic",
    "desc": "아키타입의 헌신 재주는 새로운 능력을 익히려고 쏟는 노력을 나타내며, 그래서 동시에 다른 아키타입까지 좇을 수는 없습니다. 헌신 재주를 하나 고르면, 그 아키타입의 다른 재주를 둘 더 골라 헌신을 마치기 전에는 다른 헌신 재주를 고를 수 없습니다. 그 아키타입의 다른 재주를 가지고 있는 동안에는 헌신 재주를 재훈련할 수 없습니다."
  },
  {
    "id": "cleric",
    "name_ko": "클레릭",
    "name_en": "cleric",
    "type": "mechanic",
    "desc": "이 특성이 있는 능력은 클레릭 클래스의 것입니다."
  },
  {
    "id": "druid",
    "name_ko": "드루이드",
    "name_en": "druid",
    "type": "mechanic",
    "desc": "이 특성이 있는 능력은 드루이드 클래스의 것입니다."
  },
  {
    "id": "fighter",
    "name_ko": "파이터",
    "name_en": "fighter",
    "type": "mechanic",
    "desc": "이 특성이 있는 능력은 파이터 클래스의 것입니다."
  },
  {
    "id": "ranger",
    "name_ko": "레인저",
    "name_en": "ranger",
    "type": "mechanic",
    "desc": "이 특성이 있는 능력은 레인저 클래스의 것입니다."
  },
  {
    "id": "rogue",
    "name_ko": "로그",
    "name_en": "rogue",
    "type": "mechanic",
    "desc": "이 특성이 있는 능력은 로그 클래스의 것입니다."
  },
  {
    "id": "human",
    "name_ko": "인간",
    "name_en": "human",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 인간 혈통입니다. 인간은 적응력이 뛰어난 것으로 알려진 다양한 사람들입니다. 이 특성이 있는 능력은 인간만 쓰거나 고를 수 있습니다."
  },
  {
    "id": "elf",
    "name_ko": "엘프",
    "name_en": "elf",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 엘프 혈통입니다. 엘프는 마법과 학문의 풍부한 전통을 지닌 신비로운 사람들로, 대개 저조도 시야가 있습니다. 이 특성이 있는 능력은 엘프만 쓰거나 고를 수 있습니다. 이 특성이 있는 무기는 엘프가 만들고 쓰는 것입니다."
  },
  {
    "id": "dwarf",
    "name_ko": "드워프",
    "name_en": "dwarf",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 드워프 혈통입니다. 드워프는 흔히 지하에 사는 다부진 사람들로, 대개 암시야가 있습니다. 이 특성이 있는 능력은 드워프만 쓰거나 고를 수 있습니다. 이 특성이 있는 아이템은 드워프가 만들고 쓰는 것입니다."
  },
  {
    "id": "gnome",
    "name_ko": "노움",
    "name_en": "gnome",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 노움 혈통입니다. 노움은 마법에 능하고 새로운 경험을 찾아다니는 작은 사람들로, 대개 저조도 시야가 있습니다. 이 특성이 있는 능력은 노움만 쓰거나 고를 수 있습니다. 이 특성이 있는 무기는 노움이 만들고 쓰는 것입니다."
  },
  {
    "id": "goblin",
    "name_ko": "고블린",
    "name_en": "goblin",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 작고 부산스러운 고블린류입니다. 고블린은 대개 암시야가 있습니다. 이 특성이 있는 능력은 고블린만 쓰거나 고를 수 있습니다. 이 특성이 있는 무기는 고블린이 만들고 쓰는 것입니다."
  },
  {
    "id": "halfling",
    "name_ko": "하플링",
    "name_en": "halfling",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 하플링 혈통입니다. 하플링은 운이 좋다고들 하는, 붙임성 있는 작은 방랑자들입니다. 이 특성이 있는 능력은 하플링만 쓰거나 고를 수 있습니다. 이 특성이 있는 무기는 하플링이 만들고 쓰는 것입니다."
  },
  {
    "id": "orc",
    "name_ko": "오크",
    "name_en": "orc",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 오크 혈통입니다. 피부가 녹색인 이 사람들은 대개 암시야가 있습니다. 이 특성이 있는 무기는 오크가 만들고 쓰는 것입니다."
  },
  {
    "id": "changeling",
    "name_ko": "체인질링",
    "name_en": "changeling",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 체인질링 다재다능한 유산을 지녔습니다. 체인질링은 해그와 다른 인간형 혈통 사이에서 태어난 아이들입니다. 이 특성이 있는 능력은 체인질링만 쓰거나 고를 수 있습니다."
  },
  {
    "id": "nephilim",
    "name_ko": "네피림",
    "name_en": "nephilim",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 네피림 다재다능한 유산을 지녔습니다. 네피림은 다른 차원의 불멸자를 조상으로 둔 차원의 후예입니다. 이 특성이 있는 능력은 네피림만 쓰거나 고를 수 있습니다."
  },
  {
    "id": "aiuvarin",
    "name_ko": "아이우바린",
    "name_en": "aiuvarin",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 아이우바린 다재다능한 유산을 지녔습니다. 아이우바린은 엘프나 다른 아이우바린의 피가 섞인 혼혈입니다. 이 특성이 있는 능력은 아이우바린만 쓰거나 고를 수 있습니다."
  },
  {
    "id": "dromaar",
    "name_ko": "드로마르",
    "name_en": "dromaar",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 드로마르 다재다능한 유산을 지녔습니다. 드로마르는 오크나 다른 드로마르의 피가 섞인 혼혈입니다. 이 특성이 있는 능력은 드로마르만 쓰거나 고를 수 있습니다."
  },
  {
    "id": "arcane",
    "name_ko": "비전",
    "name_en": "Arcane",
    "type": "weapon",
    "desc": "이 마법은 논리와 이성에 바탕을 둔 비전 전통에서 나옵니다. 이 특성이 있는 것은 모두 마법입니다. 이 특성이 있는 크리처는 주로 비전 마법으로 이루어졌거나 비전 마법과 깊이 이어져 있습니다."
  },
  {
    "id": "divine",
    "name_ko": "신성",
    "name_en": "Divine",
    "type": "weapon",
    "desc": "이 마법은 신격이나 그와 비슷한 근원에서 힘을 끌어오는 신성 전통에서 나옵니다. 이 특성이 있는 것은 모두 마법입니다. 이 특성이 있는 크리처는 주로 신성 마법으로 이루어졌거나 신성 마법과 깊이 이어져 있습니다."
  },
  {
    "id": "occult",
    "name_ko": "오컬트",
    "name_en": "Occult",
    "type": "weapon",
    "desc": "이 마법은 기이하고 덧없는 신비를 불러내는 오컬트 전통에서 나옵니다. 이 특성이 있는 것은 모두 마법입니다. 이 특성이 있는 크리처는 주로 오컬트 마법으로 이루어졌거나 오컬트 마법과 깊이 이어져 있습니다."
  },
  {
    "id": "primal",
    "name_ko": "원시",
    "name_en": "Primal",
    "type": "weapon",
    "desc": "이 마법은 자연계와 본능에 이어진 원시 전통에서 나옵니다. 이 특성이 있는 것은 모두 마법입니다. 이 특성이 있는 크리처는 주로 원시 마법으로 이루어졌거나 원시 마법과 깊이 이어져 있습니다."
  },
  {
    "id": "aberration",
    "name_ko": "기형체",
    "name_en": "aberration",
    "type": "mechanic",
    "desc": "기형체는 차원 너머에서 온 크리처이거나 자연의 질서가 뒤틀려 생긴 존재입니다."
  },
  {
    "id": "acid",
    "name_ko": "산성",
    "name_en": "acid",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 산성 피해를 줍니다. 이 특성이 있는 크리처는 산과 마법적으로 이어져 있습니다."
  },
  {
    "id": "additive",
    "name_ko": "첨가제",
    "name_en": "additive",
    "type": "mechanic",
    "desc": "첨가제 특성이 있는 재주는 즉석 연금술로 연금술 소모품을 만들 때 특별한 물질을 더할 수 있게 해 줍니다(즉석 약병에는 첨가제를 쓸 수 없습니다). 연금술 아이템 하나에는 첨가제를 하나만 더할 수 있고, 첨가제는 라운드당 한 번만 더할 수 있으며, 대부분의 첨가제 능력은 더할 수 있는 연금술 소모품의 종류를 정해 둡니다."
  },
  {
    "id": "adjusted",
    "name_ko": "조정됨",
    "name_en": "adjusted",
    "type": "mechanic",
    "desc": "이 장비에는 설명에 적힌 조정이 붙어 있습니다. 이 조정은 장비에 영구히 붙어 있어 다른 조정을 더하거나 다른 조정으로 바꿀 수 없습니다. 조정이 소음 특성을 더하는 것처럼 아이템의 기본 수치를 바꾼다면, 장비 표에 이미 반영되어 있습니다."
  },
  {
    "id": "adjustment",
    "name_ko": "조정",
    "name_en": "adjustment",
    "type": "mechanic",
    "desc": "이 특성이 있는 아이템은 기존 장비, 주로 갑옷, 방패, 무기를 고치는 데 씁니다. 아이템 설명에 어떤 장비를 고치는지 적혀 있습니다. 장비 하나에는 한 번에 조정 하나만 적용됩니다. 따로 적혀 있지 않으면 조정을 더하거나 떼는 데 10분짜리 활동과 수리 도구가 필요합니다."
  },
  {
    "id": "aeon",
    "name_ko": "에온",
    "name_en": "aeon",
    "type": "mechanic",
    "desc": "이 주시자들은 스스로를 현실의 수호자라 칭합니다. 전통적인 에온은 이원적인 본성과 형태를 지니고, 상반된 관심사를 품으며, 계시라 불리는 기묘한 감각 전송 혼합물로 정신감응하여 소통합니다. 액시오마이트와 그들의 창조물도 에온이지만 전통적인 에온의 특징을 모두 공유하지는 않습니다."
  },
  {
    "id": "aesir",
    "name_ko": "에시르",
    "name_en": "aesir",
    "type": "mechanic",
    "desc": "에시르는 혼돈의 차원을 지키는 호전적인 주시자로, 전투 기술을 갈고닦으며 다중우주의 끝에 벌어질 최후의 결전을 준비합니다."
  },
  {
    "id": "aftermath",
    "name_ko": "여파",
    "name_en": "aftermath",
    "type": "mechanic",
    "desc": "이 특성은 기이하고 치명적인 것에 노출된 뒤 얻은 특별한 능력을 나타내는 재주에 붙습니다."
  },
  {
    "id": "agathion",
    "name_ko": "아가시온",
    "name_en": "agathion",
    "type": "mechanic",
    "desc": "동물의 모습을 한 천족의 한 계열로, 니르바나 차원이 고향입니다. 대부분의 아가시온은 중립 선이며 암시야를 지니고, 악 피해에 약점이 있습니다."
  },
  {
    "id": "agile",
    "name_ko": "기민",
    "name_en": "agile",
    "type": "mechanic",
    "desc": "이 무기로 자기 턴에 두 번째로 공격할 때 받는 다중 공격 페널티는 -5가 아니라 -4이고, 세 번째 이후 공격에서는 -10이 아니라 -8입니다."
  },
  {
    "id": "alchemical",
    "name_ko": "연금술",
    "name_en": "alchemical",
    "type": "mechanic",
    "desc": "연금술 아이템은 연금술 시약의 반응으로 작동합니다. 따로 적혀 있지 않으면 연금술 아이템은 마법이 아니며 마법 기운을 내뿜지 않습니다. 연금술 크리처는 일부를 연금술 반응으로 움직입니다."
  },
  {
    "id": "alchemist",
    "name_ko": "연금술사",
    "name_en": "alchemist",
    "type": "mechanic",
    "desc": "연금술사 클래스의 능력을 나타냅니다."
  },
  {
    "id": "amp",
    "name_ko": "증폭",
    "name_en": "amp",
    "type": "mechanic",
    "desc": "증폭은 사이 캔트립의 성질을 바꾸는 특별한 사념체입니다. 증폭은 사이 캔트립에만 적용할 수 있으며, 자유 행동으로 집중 점수 1점을 씁니다. 다음 행동으로 사이 캔트립을 시전하면 증폭 효과를 얻습니다. 주문이 반응이나 발동 조건이 있는 자유 행동이면, 대신 그 행동의 일부로 집중 점수를 써서 증폭 효과를 더합니다. 사이 캔트립을 증폭하려면 한 곳에 집중해야 하므로, 따로 적혀 있지 않으면 사이 캔트립 하나에 증폭은 하나만 적용할 수 있고, 증폭과 주문변형 능력을 한 캔트립에 함께 적용할 수 없습니다. 증폭과 증폭한 캔트립이 같은 유형의 피해를 준다면 저항과 약점을 따질 때 피해를 합칩니다. 증폭 특성이 있는 재주는 사이 캔트립의 기본 증폭 대신 적용할 수 있는 다른 증폭을 줍니다. 증폭에 자체 효과가 있으면 그 랭크는 증폭한 캔트립의 랭크와 같습니다."
  },
  {
    "id": "amphibious",
    "name_ko": "수륙양용",
    "name_en": "amphibious",
    "type": "mechanic",
    "desc": "수륙양용 크리처는 물속에서도 공기 중에서도 숨을 쉴 수 있으며, 선호하는 환경 밖에서도 보통 무기한, 적어도 몇 시간은 버팁니다. 이런 크리처는 대개 수영 이동 속도가 있습니다. 이들의 타격과 참격 비무장 타격은 물속에서 받는 일반적인 –2 페널티를 받지 않습니다."
  },
  {
    "id": "anadi",
    "name_ko": "아나디",
    "name_en": "anadi",
    "type": "mechanic",
    "desc": "거미를 닮았고 인간의 모습을 취할 수 있는, 가룬드 출신의 은둔하는 종족입니다."
  },
  {
    "id": "analog",
    "name_ko": "아날로그",
    "name_en": "analog",
    "type": "mechanic",
    "desc": "이 무기는 첨단 전자 장치, 컴퓨터 시스템, 전기 동력원을 쓰지 않지만 첨단 기술로 제조되고 보정되었습니다. 이 무기는 기술을 대상으로 하는 능력에 면역입니다. 이 무기에 고대 특성도 없다면 무기 룬이 작동하지 않습니다."
  },
  {
    "id": "android",
    "name_ko": "안드로이드",
    "name_en": "android",
    "type": "mechanic",
    "desc": "인공적인 방법으로 만들어진 합성 인간형 혈통입니다. 누메리아에 가장 많습니다."
  },
  {
    "id": "angel",
    "name_ko": "천사",
    "name_en": "angel",
    "type": "mechanic",
    "desc": "전령이자 전사인 천족의 한 계열입니다. 대부분의 천사는 신성하며 암시야를 지니고, 불경한 것에 약점이 있습니다."
  },
  {
    "id": "animal",
    "name_ko": "동물",
    "name_en": "animal",
    "type": "mechanic",
    "desc": "동물은 지능이 비교적 낮은 크리처입니다. 보통 지능 수정치가 -4를 넘지 않고, 언어를 말하지 못하며, 지능 기반 기술에 숙련될 수 없습니다."
  },
  {
    "id": "animist",
    "name_ko": "애니미스트",
    "name_en": "animist",
    "type": "mechanic",
    "desc": "애니미스트 클래스의 능력을 나타냅니다."
  },
  {
    "id": "apex",
    "name_ko": "정점",
    "name_en": "apex",
    "type": "mechanic",
    "desc": "정점 특성이 있는 아이템에 투자하면 능력치 하나가 좋아집니다. 그 능력치 수정치가 1 오르거나 +4가 되며, 둘 중 높은 쪽을 적용합니다. 투자가 끝날 때까지 새 능력치 수정치의 모든 혜택을 받습니다. 예를 들어 그 능력치를 쓰는 굴림이 오를 뿐 아니라, 지능이 오르면 기술 하나에 더 숙련되고 언어 하나를 더 배우며, 건강이 오르면 HP가 늘어납니다. 에이펙스 아이템은 24시간 안에 처음 투자할 때만 이 혜택을 주고, 한 번에 에이펙스 아이템 하나의 혜택만 받을 수 있습니다. 이미 에이펙스 아이템에 투자한 상태에서 다른 에이펙스 아이템에 투자하면 능력치 수정치 증가는 얻지 못하지만, 아이템 투자의 다른 효과는 얻습니다."
  },
  {
    "id": "aphorite",
    "name_ko": "아포라이트",
    "name_en": "aphorite",
    "type": "mechanic",
    "desc": "법의 차원 액시스의 존재에게서 내려온 차원 혈손의 한 갈래입니다."
  },
  {
    "id": "apparition",
    "name_ko": "유령",
    "name_en": "apparition",
    "type": "mechanic",
    "desc": "유령은 대개 물질계에 들어오거나 영향을 미칠 힘, 결속, 집착이 없는 영적 존재입니다. 고스트나 망령과 달리 유령은 살아 있는 크리처였던 적이 없어도 되며, 특별히 의미 깊은 장소나 사건의 영적 기억일 수도 있습니다. 유령은 다른 사람이나 사물과 상호작용하려면 애니미스트에게 의지하며, 조율된 애니미스트의 것이 아닌 주문과 능력의 대상이 되거나 영향을 받지 않는 것이 보통입니다. 영혼에 영향을 주는 애니미스트 재주와 능력은 그렇다고 명시한 경우에만 유령에 영향을 줍니다. 유령 특성이 있는 애니미스트 능력은 하나 이상의 유령이 당신과 함께 행동하는 것을 나타냅니다. 유령 능력을 쓰려면 적어도 유령 하나에 조율되어 있어야 하며, 어떤 능력은 요구 사항에 조율해야 할 유령을 더 구체적으로 적어 둡니다. 보통은 매일 준비 때 늘 유령에 조율한다고 보지만, 드문 상황이나 특정 애니미스트 능력의 결과로 유령이 흩어지거나 잠시 떨어질 수 있습니다. 흩어진 유령에는 조율되어 있지 않습니다."
  },
  {
    "id": "aquadynamic",
    "name_ko": "물살을 가르는",
    "name_en": "aquadynamic",
    "type": "mechanic",
    "desc": "이 갑옷은 물속에서 쓰도록 유선형으로 설계되었고 요소요소에 부력 있는 재료를 썼습니다. 물이나 비슷한 액체 속에서 하는 곡예와 운동 판정에 갑옷 판정 페널티를 적용하지 않습니다."
  },
  {
    "id": "aquatic",
    "name_ko": "수생",
    "name_en": "aquatic",
    "type": "mechanic",
    "desc": "수생 크리처는 물속이 집입니다. 이들의 타격과 참격 비무장 타격은 물속에서 받는 일반적인 –2 페널티를 받지 않습니다. 수생 크리처는 물로 숨 쉴 수 있지만 공기로는 숨 쉴 수 없습니다."
  },
  {
    "id": "archetype",
    "name_ko": "아키타입",
    "name_en": "archetype",
    "type": "mechanic",
    "desc": "이 재주는 아키타입에 속합니다."
  },
  {
    "id": "archon",
    "name_ko": "아콘",
    "name_en": "archon",
    "type": "mechanic",
    "desc": "이 천족 계열은 천국의 수호자이며 대개 신성합니다. 암시야를 지니고 불경한 것에 약점이 있습니다."
  },
  {
    "id": "ardande",
    "name_ko": "아르단드",
    "name_en": "ardande",
    "type": "mechanic",
    "desc": "아르단드는 키지다르를 비롯한 나무 원소의 존재에게서 내려온 차원 혈손입니다."
  },
  {
    "id": "artifact",
    "name_ko": "유물",
    "name_en": "artifact",
    "type": "mechanic",
    "desc": "이 특성이 있는 아이템은 유물입니다. 이런 마법 아이템은 일반적인 방법으로 제작할 수 없고 일반적인 방법으로 손상시킬 수도 없습니다. 유물은 언제나 희귀하거나 고유합니다."
  },
  {
    "id": "astral",
    "name_ko": "아스트랄",
    "name_en": "astral",
    "type": "mechanic",
    "desc": "아스트랄 크리처는 아스트랄 차원 태생입니다. 아스트랄 차원의 기본 환경 효과를 견딜 수 있습니다."
  },
  {
    "id": "asura",
    "name_ko": "아수라",
    "name_en": "asura",
    "type": "mechanic",
    "desc": "이 질서 악마들은 신의 실수가 물리적으로 드러난 존재입니다. 아수라는 보통 암시야를 지니고, 저주에 면역이며, 선에 약점이 있습니다."
  },
  {
    "id": "athamaru",
    "name_ko": "아타마루",
    "name_en": "athamaru",
    "type": "mechanic",
    "desc": "아타마루는 물고기를 닮은 수생 인간형입니다."
  },
  {
    "id": "attached",
    "name_ko": "부착",
    "name_en": "attached",
    "type": "mechanic",
    "desc": "부착 무기는 다른 장비와 결합해야 쓸 수 있습니다. 특성에 어떤 아이템에 부착해야 하는지 적혀 있습니다. 부착 무기로 공격하려면 그 무기가 붙은 아이템을 들거나 착용하고 있어야 합니다. 예를 들어 방패 가시는 방패에 부착되어, 방패 치기 대신 가시로 공격할 수 있습니다. 부착 무기는 보통 아이템에 볼트로 고정하거나 아이템에 내장하며, 아이템 하나에는 대개 무기 하나만 부착할 수 있습니다. 10분 동안 작업하고 DC 10 제작 판정에 성공하면 무기를 아이템에 붙일 수 있으며, 필요하면 이전 아이템에서 떼어 내는 시간도 여기에 포함됩니다. 아이템이 파괴되어도 부착된 무기는 대개 건질 수 있습니다. 보통 무기가 붙은 아이템이 파손되면 그 무기를 쓸 수 없습니다."
  },
  {
    "id": "aura",
    "name_ko": "오라",
    "name_en": "aura",
    "type": "mechanic",
    "desc": "오라는 당신에게서 끊임없이 퍼져 나가 일정 반경 안의 크리처에게 영향을 주는 발산입니다. 오라는 아이템의 마법적 흔적을 뜻하기도 합니다."
  },
  {
    "id": "automaton",
    "name_ko": "오토마톤",
    "name_en": "automaton",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 오토마톤 혈통입니다."
  },
  {
    "id": "awakened-animal",
    "name_ko": "깨어난 동물",
    "name_en": "awakened-animal",
    "type": "mechanic",
    "desc": "깨어난 동물은 지성을 얻기 전에는 평범한 크리처였습니다."
  },
  {
    "id": "azarketi",
    "name_ko": "아자케티",
    "name_en": "azarketi",
    "type": "mechanic",
    "desc": "내해 지역의 바다에서 사는 수륙양용 인간형으로, 아즐란트 사람들의 후손이라고 전해집니다. 아가미인 또는 하급 아즐란티라고도 불립니다. 아자케티는 수생 공동체에서 살도록 적응한 인간의 한 갈래입니다. 아가미, 물갈퀴 달린 손발가락, 작은 지느러미가 있으며 물속에서도 물 밖에서도 살 수 있습니다."
  },
  {
    "id": "azata",
    "name_ko": "아자타",
    "name_en": "azata",
    "type": "mechanic",
    "desc": "엘리시움이 고향인 천족 계열입니다. 대개 신성하며 암시야를 지니고, 냉철과 불경한 것에 약점이 있습니다."
  },
  {
    "id": "backstabber",
    "name_ko": "배후 공격",
    "name_en": "backstabber",
    "type": "mechanic",
    "desc": "무방비 상태인 크리처를 맞히면 이 무기는 일반 피해에 더해 정밀 피해 1을 줍니다. 무기가 +3 무기면 정밀 피해가 2로 늘어납니다."
  },
  {
    "id": "backswing",
    "name_ko": "반동",
    "name_en": "backswing",
    "type": "mechanic",
    "desc": "이 무기로 빗나간 공격의 반동을 다음 공격으로 이어 갈 수 있습니다. 자기 턴에 이 무기로 공격이 빗나가면, 그 턴이 끝나기 전에 이 무기로 하는 다음 공격에 +1 상황 보너스를 받습니다."
  },
  {
    "id": "barbarian",
    "name_ko": "바바리안",
    "name_en": "barbarian",
    "type": "mechanic",
    "desc": "바바리안 클래스의 능력을 나타냅니다."
  },
  {
    "id": "bard",
    "name_ko": "바드",
    "name_en": "bard",
    "type": "mechanic",
    "desc": "바드 클래스의 능력을 나타냅니다."
  },
  {
    "id": "barding",
    "name_ko": "마갑",
    "name_en": "barding",
    "type": "mechanic",
    "desc": "동물을 위한 특별한 갑옷인 마갑을 살 수 있습니다. 모든 동물은 경마갑에 숙련되어 있고, 전투 훈련을 받은 동물은 중마갑에도 숙련되어 있습니다. 마갑은 다음을 빼면 갑옷과 같은 규칙을 따릅니다. 마갑의 가격과 부피는 동물의 크기에 따라 달라집니다. 갑옷과 달리 마갑의 근력 항목은 수치가 아니라 수정치로 적습니다. 마갑에는 마법 룬을 새길 수 없지만, 특별한 마법 마갑을 구할 수도 있습니다."
  },
  {
    "id": "beast",
    "name_ko": "야수",
    "name_en": "beast",
    "type": "mechanic",
    "desc": "동물과 비슷하지만 지능 수정치가 -3 이상인 크리처는 보통 야수입니다. 동물과 달리 야수는 말하고 추론할 수도 있습니다."
  },
  {
    "id": "beastkin",
    "name_ko": "비스트킨",
    "name_en": "beastkin",
    "type": "mechanic",
    "desc": "동물의 모습으로 일부 또는 완전히 변신할 수 있는 인간형입니다."
  },
  {
    "id": "blight",
    "name_ko": "병폐",
    "name_en": "blight",
    "type": "mechanic",
    "desc": "병해는 자연의 분노가 타락한 것입니다."
  },
  {
    "id": "boggard",
    "name_ko": "보가드",
    "name_en": "boggard",
    "type": "mechanic",
    "desc": "보가드는 개구리를 닮은 인간형입니다. 보통 암시야를 지닙니다."
  },
  {
    "id": "bomb",
    "name_ko": "폭탄",
    "name_en": "bomb",
    "type": "mechanic",
    "desc": "연금술 폭탄은 폭탄이 크리처나 물체를 맞히면 폭발하는 불안정한 연금술 재료를 섞은 것입니다. 대부분의 연금술 폭탄은 피해를 주지만, 다른 효과를 내는 것도 있습니다."
  },
  {
    "id": "bottled-breath",
    "name_ko": "병에 담은 숨결",
    "name_en": "bottled-breath",
    "type": "mechanic",
    "desc": "숨결 병은 구름과 안개를 담은 마법 병으로, 공기의 차원 주민들이 처음 만들었습니다. 숨결 병 특성이 있는 아이템은 직접 들이마시거나 다른 크리처에게 들이마시게 하면서 활성화할 수 있습니다."
  },
  {
    "id": "brace",
    "name_ko": "버팀",
    "name_en": "brace",
    "type": "mechanic",
    "desc": "보호대 무기는 움직이는 적에게 피해를 주는 데 효과적입니다. 도달 거리 안으로 움직이는 적을 타격하려고 대비하면, 다음 턴 시작까지 보호대 무기로 하는 타격이 무기 피해 주사위마다 정밀 피해 2를 추가로 줍니다."
  },
  {
    "id": "bravado",
    "name_ko": "브라바도",
    "name_en": "bravado",
    "type": "mechanic",
    "desc": "이 특성이 있는 행동은 판정 결과에 따라 화려함을 줄 수 있습니다. 브라바도 행동의 판정에 성공하면 화려함을 얻고, 실패하면(대실패는 제외) 다음 턴이 끝날 때까지만 화려함을 얻습니다. 실패나 크리처의 면역 때문에 행동에 다른 효과가 없어도 이 효과는 적용됩니다."
  },
  {
    "id": "brutal",
    "name_ko": "난폭한",
    "name_en": "brutal",
    "type": "mechanic",
    "desc": "이 특성이 있는 원거리 공격은 명중 굴림에 민첩 대신 근력 수정치를 씁니다."
  },
  {
    "id": "bugbear",
    "name_ko": "버그베어",
    "name_en": "bugbear",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 털이 많고 은밀한 고블린류입니다. 버그베어는 대개 암시야를 지닙니다."
  },
  {
    "id": "bulwark",
    "name_ko": "방어벽",
    "name_en": "bulwark",
    "type": "mechanic",
    "desc": "이 갑옷은 몸을 빈틈없이 감싸 일부 피해 효과에 대해 이점을 줍니다. 화염구처럼 피해를 주는 효과를 피하는 반사 내성에 민첩 수정치 대신 +3 수정치를 더합니다."
  },
  {
    "id": "caligni",
    "name_ko": "칼리니",
    "name_en": "caligni",
    "type": "mechanic",
    "desc": "지하에 사는 이 종족은 암시야를 지니며, 일부는 어둠을 만들어 내는 힘도 있습니다."
  },
  {
    "id": "calling",
    "name_ko": "부름",
    "name_en": "calling",
    "type": "mechanic",
    "desc": "부름 특성은 캐릭터가 처음 신화의 힘을 얻을 때 고르는 규칙상 선택지를 나타냅니다. 모든 부름은 신화 점수를 쓰고 되찾는 방법을 줍니다."
  },
  {
    "id": "capacity",
    "name_ko": "장탄",
    "name_en": "capacity",
    "type": "mechanic",
    "desc": "용량 특성이 있는 무기는 보통 탄환을 한 발씩 담는 총열이나 약실이 여럿입니다. 용량 뒤에는 항상 총열이나 약실의 수가 붙습니다. 용량 무기를 쏜 뒤에는 빈손이 필요 없는 상호작용 행동으로 장전된 다음 총열이나 약실을 고를 수 있습니다. 쏜 총열이나 약실은 각각 따로 상호작용 행동을 써서 재장전합니다."
  },
  {
    "id": "catalyst",
    "name_ko": "촉매",
    "name_en": "catalyst",
    "type": "mechanic",
    "desc": "촉매 특성이 있는 아이템은 특정 주문을 바꾸거나 키우는 소모성 물질 주문 재료입니다. 촉매를 활성화하는 것은 주문 시전의 일부입니다. 촉매의 활성화 항목에 적힌 대로 주문 시전에 드는 행동 수가 늘어날 수 있습니다. 또한 주문에 조작 특성이 없었다면 조작 특성을 얻습니다. 촉매는 주문의 일부가 되므로 주문 시전의 일부로 촉매를 꺼낼 수 있습니다."
  },
  {
    "id": "catfolk",
    "name_ko": "캣포크",
    "name_en": "catfolk",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 캣포크 혈통입니다. 캣포크는 고양이의 특징을 지닌 인간형입니다."
  },
  {
    "id": "celestial",
    "name_ko": "천상체",
    "name_en": "celestial",
    "type": "mechanic",
    "desc": "신성한 차원에서 왔거나 그곳과 깊이 이어진 크리처를 천상체라 부릅니다. 천상체는 외부 구체에 있는 차원들의 기본 환경 효과를 견딜 수 있습니다."
  },
  {
    "id": "censer",
    "name_ko": "향로",
    "name_en": "censer",
    "type": "mechanic",
    "desc": "향로는 향을 태우는 장식 용기로, 대개 금속이나 도기로 만듭니다. 향로 특성이 있는 아이템을 활성화하려면 향을 채워야 하며, 활성화하면 향에 불이 붙어 향로에서 연기 구름이 피어오릅니다."
  },
  {
    "id": "centaur",
    "name_ko": "켄타우로스",
    "name_en": "centaur",
    "type": "mechanic",
    "desc": "켄타우로스는 상체가 인간형이고 하체가 말의 모습입니다."
  },
  {
    "id": "certain-kill",
    "name_ko": "Certain Kill",
    "name_en": "certain-kill",
    "type": "mechanic",
    "desc": "등대지기는 유리 등대 안에 있는 동안 확살 기예를 쓸 수 있습니다. 확살 특성이 있는 이 능력을 쓰면 사용자가 기술을 불러낼 때 등대의 구조에 뚜렷한 뒤틀림이 생깁니다. 다만 각 기술은 등대지기 한 명이 나머지 동료에게서 반차원의 지휘권을 잠시 넘겨받아야 하므로, 한 라운드에 등대지기 전체를 통틀어 확살 기예는 하나만 쓸 수 있습니다."
  },
  {
    "id": "champion",
    "name_ko": "챔피언",
    "name_en": "champion",
    "type": "mechanic",
    "desc": "챔피언 클래스의 능력을 나타냅니다."
  },
  {
    "id": "charau-ka",
    "name_ko": "차라우카",
    "name_en": "charau-ka",
    "type": "mechanic",
    "desc": "만드릴을 닮은 인간형으로, 잔혹한 전사입니다. 차라우카 다수가 우사로에 삽니다."
  },
  {
    "id": "climbing",
    "name_ko": "등반",
    "name_en": "climbing",
    "type": "mechanic",
    "desc": "무기를 든 손으로 등반할 수 있습니다."
  },
  {
    "id": "clockwork",
    "name_ko": "시계장치",
    "name_en": "clockwork",
    "type": "mechanic",
    "desc": "시계장치는 특정한 기능을 하도록 프로그램할 수 있는 정교하고 복잡한 구조물입니다."
  },
  {
    "id": "coagulant",
    "name_ko": "응고제",
    "name_en": "coagulant",
    "type": "mechanic",
    "desc": "응고제 특성이 있는 치유 연금술 아이템은 짧은 시간에 여러 번 쓰면 효과가 떨어집니다. 응고제 특성이 있는 아이템으로 HP를 회복한 크리처는 10분 동안 다른 응고제 아이템으로 HP를 회복하는 것에 일시적으로 면역이 됩니다(그 아이템의 다른 효과에는 면역이 아닙니다)."
  },
  {
    "id": "cobbled",
    "name_ko": "급조",
    "name_en": "cobbled",
    "type": "mechanic",
    "desc": "이 총기는 급조되어 오발하기 쉽습니다. 아무리 잘 손질해도 명중 굴림에 실패하면 공격이 빗나가고 DC 5 단순 판정을 굴려야 합니다. 이 판정에 실패하면 무기가 오발합니다."
  },
  {
    "id": "coda",
    "name_ko": "코다",
    "name_en": "coda",
    "type": "mechanic",
    "desc": "코다 특성이 있는 악기는 대체로 지팡이처럼 작동하며 지팡이 특성이 있습니다. 차이는 두 가지입니다. 코다 악기는 악기 모양이고, 바드만 준비할 수 있습니다. 실제 지팡이가 아니므로 코다 악기로 공격할 수 없고 무기 룬을 새길 수도 없습니다. 코다 악기를 준비하려면 악기에 담긴 주문과 관련된 곡의 주요 부분을 연주해야 합니다. 옛 명곡이든 직접 지은 곡이든 상관없습니다. 그러면 악기 안에 마법적 울림이 남아, 그날 나중에 코다를 연주해 곡을 마무리할 수 있습니다."
  },
  {
    "id": "cold",
    "name_ko": "냉기",
    "name_en": "cold",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 냉기 피해를 줍니다. 이 특성이 있는 크리처는 마법적 냉기와 이어져 있습니다."
  },
  {
    "id": "combination",
    "name_ko": "조합",
    "name_en": "combination",
    "type": "mechanic",
    "desc": "근접 무기와 총기의 기능을 독특하거나 특이한 방식으로 결합한 무기의 특성입니다. 조합 무기에는 총기로 쓰는 형태와 근접 무기로 쓰는 형태가 모두 있습니다."
  },
  {
    "id": "comfort",
    "name_ko": "편안함",
    "name_en": "comfort",
    "type": "mechanic",
    "desc": "이 갑옷은 무척 편해서 입은 채로도 평소처럼 쉴 수 있습니다."
  },
  {
    "id": "common",
    "name_ko": "일반",
    "name_en": "common",
    "type": "mechanic",
    "desc": "다른 희귀도 특성(고급, 희귀, 고유)이 적혀 있지 않은 것은 모두 자동으로 일반 특성을 지닙니다. 이 희귀도는 선행 조건을 충족하는 모든 플레이어가 그 능력, 아이템, 주문을 쓸 수 있다는 뜻입니다. 이 희귀도의 크리처는 대체로 잘 알려져 있으며 알맞은 소환 주문으로 소환할 수 있습니다."
  },
  {
    "id": "companion",
    "name_ko": "동료",
    "name_en": "companion",
    "type": "mechanic",
    "desc": "이 특성이 있는 아이템은 동물 동료나 그와 비슷한 크리처가 착용할 수 있습니다. 동료는 아이템을 둘까지 투자할 수 있습니다."
  },
  {
    "id": "complex",
    "name_ko": "복잡한",
    "name_en": "complex",
    "type": "mechanic",
    "desc": "이 특성이 있는 위험 요소는 조우에서 턴을 가집니다."
  },
  {
    "id": "composite",
    "name_ko": "합성",
    "name_en": "composite",
    "type": "mechanic",
    "desc": "합성 충동은 여러 원소를 결합합니다. 합성 특성이 있는 충동은 당신의 키네틱 원소에 충동 특성에 적힌 원소가 모두 있을 때만 얻을 수 있습니다."
  },
  {
    "id": "composition",
    "name_ko": "작곡",
    "name_en": "composition",
    "type": "mechanic",
    "desc": "작곡 캔트립이나 집중 주문을 시전하려면 공연의 한 종류를 씁니다. 청각 공연이 필요한 주문이면 시를 낭송하거나 노래를 부르거나 극적인 독백을 할 수 있습니다. 시각 공연이 필요한 주문이면 춤을 추거나 무언극을 할 수 있습니다. 작곡 주문은 턴마다 하나만 시전할 수 있고, 한 번에 하나만 활성화할 수 있습니다. 새 작곡 주문을 시전하면 이전 작곡 주문의 진행 중인 효과는 즉시 끝납니다."
  },
  {
    "id": "concealable",
    "name_ko": "숨기기 쉬움",
    "name_en": "concealable",
    "type": "mechanic",
    "desc": "이 무기는 눈에 띄지 않거나 쉽게 숨길 수 있게 만들어졌습니다. 이 특성이 있는 무기를 숨기거나 감추는 은신 판정과 DC에 +2 상황 보너스를 받습니다."
  },
  {
    "id": "concussive",
    "name_ko": "충격",
    "name_en": "concussive",
    "type": "mechanic",
    "desc": "이 무기는 찌르는 만큼 짓뭉갭니다. 이 무기의 피해에 대한 크리처의 저항이나 면역을 정할 때, 관통과 타격에 대한 저항이나 면역 중 약한 쪽을 씁니다. 예를 들어 크리처가 관통에 면역이고 타격 피해에는 저항이나 면역이 없다면, 뇌진탕 무기의 피해를 모두 받습니다. 모든 물리 피해나 모든 피해에 대한 저항과 면역은 평소대로 적용합니다."
  },
  {
    "id": "conrasu",
    "name_ko": "콘라수",
    "name_en": "conrasu",
    "type": "mechanic",
    "desc": "의식을 얻은 우주의 힘으로 이루어져 독특한 외골격 안에 사는 종족입니다."
  },
  {
    "id": "construct",
    "name_ko": "구조물",
    "name_en": "construct",
    "type": "mechanic",
    "desc": "구조물은 활력이나 공허가 아닌 힘으로 움직이는 인공 크리처입니다. 구조물은 무지성인 경우가 많고, 출혈, 죽음 효과, 질병, 치유, 비살상 공격, 독, 영혼, 활력, 공허, 그리고 파멸, 탈력, 피로, 마비, 메스꺼움, 무의식 상태에 면역이며, 몸을 만든 재료에 따라 경도를 지닐 수 있습니다. 구조물은 살아 있는 크리처도 언데드도 아닙니다. 구조물 크리처는 HP가 0이 되면 파괴됩니다."
  },
  {
    "id": "consumable",
    "name_ko": "소모품",
    "name_en": "consumable",
    "type": "mechanic",
    "desc": "이 특성이 있는 아이템은 한 번만 쓸 수 있습니다. 따로 적혀 있지 않으면 활성화한 뒤 파괴됩니다. 소모품에는 연금술 아이템과 두루마리나 부적 같은 마법 소모품이 있습니다. 캐릭터가 소모품을 만들 때는 네 개씩 묶어서 만들 수 있습니다."
  },
  {
    "id": "contingency",
    "name_ko": "우발 대비",
    "name_en": "contingency",
    "type": "mechanic",
    "desc": "이 특성이 있는 주문은 주문의 효과가 이어지는 동안 행동을 하나 줍니다. 대개 특별한 발동 조건이 있는 반응입니다. 보통 24시간처럼 지속 시간이 깁니다. 컨틴전시 특성이 있는 주문이나 컨틴전시 주문은 한 번에 하나만 활성화할 수 있습니다. 컨틴전시 특성이 있는 다른 주문이나 컨틴전시를 시전하면 새 시전이 이전 것을 대체합니다."
  },
  {
    "id": "contract",
    "name_ko": "계약",
    "name_en": "contract",
    "type": "mechanic",
    "desc": "계약은 여러 당사자 사이에 합의를 마법으로 성립시키는 아이템으로, 대개 마법적 혜택을 줍니다."
  },
  {
    "id": "critical-fusion",
    "name_ko": "크리티컬 퓨전",
    "name_en": "critical-fusion",
    "type": "mechanic",
    "desc": "치명 융합은 조합 무기의 새 특성으로, 총기가 장전된 상태에서 조합 무기의 근접 형태로 근접 공격을 할 때 치명타 특화 효과의 선택지 두 가지를 더 줍니다. 둘 중 하나를 쓰기로 하면 근접 형태의 일반 치명타 특화 효과를 대체합니다. 첫째, 총기를 발사해 큰 굉음과 충격을 일으키고, 근접 무기 그룹의 치명타 특화 효과 대신 총기의 치명타 특화 효과를 씁니다. 둘째, 총기를 발사해 치명타의 기세를 키우거나 근접 공격과 동시에 적을 쏘아, 무기 피해 주사위마다 피해 2를 추가로 줍니다. 두 선택지 모두 총기를 발사하므로, 대개 다시 쏘기 전에 재장전해야 합니다."
  },
  {
    "id": "cursebound",
    "name_ko": "저주에 묶인",
    "name_en": "cursebound",
    "type": "mechanic",
    "desc": "이 특성이 있는 능력은 신성한 통찰을 얻는 대가로 신탁 저주가 영혼을 더 옥죄게 하여 저주에 묶인 상태를 줍니다(아래 참조). 저주에 묶인 능력을 쓰면 저주에 묶인 1이 되고, 이미 저주에 묶인 상태라면 그 값이 1 오릅니다. 저주에 묶인 능력은 신탁 저주와 직접 이어져 있으므로, 신탁 저주가 없거나 이미 저주에 묶인 값이 최대라면 쓸 수 없습니다. 저주에 묶인 능력의 단점은 주문이나 다른 효과로 줄이거나 피할 수 없으며, 재집중하여 저주에 묶인 상태를 없애면 모든 저주에 묶인 능력의 효과가 끝납니다. 방어를 요구하는 저주에 묶인 능력은 따로 적혀 있지 않으면 당신의 주문 명중 수정치나 주문 DC를 씁니다."
  },
  {
    "id": "cursed",
    "name_ko": "저주받은",
    "name_en": "cursed",
    "type": "mechanic",
    "desc": "이 특성이 있는 아이템은 주인에게 말썽을 일으키도록 저주받았습니다. 아이템을 식별해도 저주는 감지되지 않지만, 대성공하면 저주가 있다는 것과 그 정확한 성질이 드러납니다. 저주받은 아이템은 한 번 발동되거나 처음 투자된 뒤에는 버릴 수 없습니다. 저주가 풀려야만 아이템을 뗄 수 있습니다."
  },
  {
    "id": "daemon",
    "name_ko": "데이몬",
    "name_en": "daemon",
    "type": "mechanic",
    "desc": "황량한 아바돈 차원에서 생겨난 악마 계열로, 대부분의 데이몬은 구제할 수 없을 만큼 불경합니다. 대개 암시야를 지니고 신성한 것에 약점이 있습니다."
  },
  {
    "id": "darvakka",
    "name_ko": "다르바카",
    "name_en": "darvakka",
    "type": "mechanic",
    "desc": "저승과 공허에 뒤틀린 엔트로피의 언데드 크리처입니다."
  },
  {
    "id": "deadly",
    "name_ko": "치명",
    "name_en": "deadly",
    "type": "mechanic",
    "desc": "치명타가 나면 이 무기는 적힌 크기의 무기 피해 주사위를 하나 더합니다. 무기 피해를 두 배로 한 뒤에 굴립니다. 무기에 상급 강타 룬이 있으면 주사위가 둘, 최상급 강타 룬이 있으면 셋으로 늘어납니다. 예를 들어 상급 강타 룬이 있는 레이피어는 치명타 때 관통 피해 2d8을 추가로 줍니다. 무기의 일반 피해 주사위 크기를 바꾸는 능력은 치명 주사위의 크기를 바꾸지 않습니다."
  },
  {
    "id": "demon",
    "name_ko": "데몬",
    "name_en": "demon",
    "type": "mechanic",
    "desc": "외부 균열에서 왔거나 그곳에 기원을 둔 악마 계열입니다. 대부분 구제할 수 없을 만큼 불경하며 암시야를 지니고, 냉철과 신성한 것에 약점이 있습니다."
  },
  {
    "id": "dero",
    "name_ko": "데로",
    "name_en": "dero",
    "type": "mechanic",
    "desc": "이 인간형 계열은 암흑지대에 버려진 뒤 어둠과 혼란에 빠진 요정 크리처의 후손입니다. 혼란에 면역이며 햇빛에 취약합니다."
  },
  {
    "id": "deviant",
    "name_ko": "일탈",
    "name_en": "deviant",
    "type": "mechanic",
    "desc": "이 특성은 기이한 초자연이나 초상 능력을 나타냅니다."
  },
  {
    "id": "devil",
    "name_ko": "데빌",
    "name_en": "devil",
    "type": "mechanic",
    "desc": "지옥에서 온 악마 계열로, 대부분의 데빌은 구제할 수 없을 만큼 불경합니다. 대개 상급 암시야, 화염 면역, 정신감응을 지니고 신성한 것에 약점이 있습니다."
  },
  {
    "id": "dhampir",
    "name_ko": "담피르",
    "name_en": "dhampir",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 담피르 다재다능한 유산을 지닙니다. 뱀파이어와 다른 혈통 사이에서 태어난 인간형입니다."
  },
  {
    "id": "dinosaur",
    "name_ko": "공룡",
    "name_en": "dinosaur",
    "type": "mechanic",
    "desc": "선사 시대부터 살아남은 파충류입니다."
  },
  {
    "id": "disarm",
    "name_ko": "무장 해제",
    "name_en": "disarm",
    "type": "mechanic",
    "desc": "빈손이 없어도 이 무기로 운동 기술을 써서 무장 해제할 수 있습니다. 이때 무기의 도달 거리를 쓰고(당신의 것과 다르다면), 무기의 명중 굴림 아이템 보너스가 있으면 운동 판정에 아이템 보너스로 더합니다. 이 무기로 무장 해제하는 판정에 대실패하면, 무기를 떨어뜨리고 대실패 대신 실패의 효과를 받을 수 있습니다. 대성공했을 때 아이템을 빼앗으려면 여전히 빈손이 필요합니다."
  },
  {
    "id": "div",
    "name_ko": "디브",
    "name_en": "div",
    "type": "mechanic",
    "desc": "디브는 아바돈의 황무지에서 사악한 지니의 영혼으로부터 생겨난 악마 계열입니다. 대부분의 디브는 중립 악입니다. 대개 상급 암시야를 지니고 냉철과 선 피해에 약점이 있습니다."
  },
  {
    "id": "double-barrel",
    "name_ko": "더블 배럴",
    "name_en": "double-barrel",
    "type": "mechanic",
    "desc": "이 무기에는 따로 장전하는 총열이 둘 있습니다. 타격 한 번에 더블 배럴 무기의 두 총열을 모두 쏘면 무기 피해 주사위가 한 단계 커집니다. 무기에 필살 특성이 있으면 필살 주사위가 한 단계 커집니다."
  },
  {
    "id": "downtime",
    "name_ko": "막간",
    "name_en": "downtime",
    "type": "mechanic",
    "desc": "이 특성이 있는 활동은 하루 이상 걸리며, 막간에만 쓸 수 있습니다."
  },
  {
    "id": "dragon",
    "name_ko": "용",
    "name_en": "dragon",
    "type": "mechanic",
    "desc": "용은 파충류 크리처로, 날개가 있거나 날 수 있는 경우가 많습니다. 대부분 마법 에너지를 내뿜을 수 있고 수면과 마비에 면역입니다."
  },
  {
    "id": "dragonblood",
    "name_ko": "용혈",
    "name_en": "dragonblood",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 용혈 다재다능한 유산을 지닙니다. 용의 혈통에서 태어났으며 용의 모습을 띠는 경우가 많습니다."
  },
  {
    "id": "dream",
    "name_ko": "꿈",
    "name_en": "dream",
    "type": "mechanic",
    "desc": "꿈의 차원 태생의 크리처는 다양한 능력을 지닐 수 있지만, 악몽의 영역 렝과 관련된 크리처는 거의 언제나 불경하며 그 영역의 얼어붙는 추위에 면역입니다."
  },
  {
    "id": "drug",
    "name_ko": "약물",
    "name_en": "drug",
    "type": "mechanic",
    "desc": "이 특성이 있는 아이템은 약물로, 해로운 부작용과 장기적 대가에 더해 단기적 이점을 주는 독입니다. 크리처는 어떤 약물을 쓸 때마다 그 약물의 중독에 대한 내성 굴림도 시도해야 합니다."
  },
  {
    "id": "duskwalker",
    "name_ko": "더스크워커",
    "name_en": "duskwalker",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 더스크워커 다재다능한 유산을 지닙니다. 더스크워커는 사이코폼프의 초자연적 에너지가 스민 차원 혈손입니다. 이 특성이 있는 능력은 더스크워커만 쓰거나 고를 수 있습니다."
  },
  {
    "id": "eidolon",
    "name_ko": "에이돌론",
    "name_en": "eidolon",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 소환사의 에이돌론입니다. 이 특성이 있는 아이템은 에이돌론이 착용할 수 있습니다. 에이돌론은 아이템을 둘까지 투자할 수 있습니다."
  },
  {
    "id": "electricity",
    "name_ko": "전기",
    "name_en": "electricity",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 전기 피해를 줍니다. 이 특성이 있는 크리처는 전기와 마법적으로 이어져 있습니다."
  },
  {
    "id": "elemental",
    "name_ko": "원소",
    "name_en": "elemental",
    "type": "mechanic",
    "desc": "원소와 직접 이어져 있으며 원소 차원 태생인 크리처입니다. 원소 크리처는 숨 쉴 필요가 없습니다."
  },
  {
    "id": "elixir",
    "name_ko": "엘릭서",
    "name_en": "elixir",
    "type": "mechanic",
    "desc": "엘릭서는 마셔서 쓰는 연금술 액체입니다."
  },
  {
    "id": "esoterica",
    "name_ko": "에소테리카",
    "name_en": "esoterica",
    "type": "mechanic",
    "desc": "에소테리카 특성은 당신이 지니고 다니는 다양한 부적, 초자연적 장신구 같은 물건을 활용하는 타우마투르그 재주와 클래스 특성에 많이 붙습니다. 에소테리카 특성이 있는 능력을 쓰려면 에소테리카를 지니고 있어야 합니다. 보통은 늘 에소테리카를 지니고 있다고 보지만, 드물게 수중에 없거나 장비를 빼앗길 수도 있습니다."
  },
  {
    "id": "ethereal",
    "name_ko": "에테리얼",
    "name_en": "ethereal",
    "type": "mechanic",
    "desc": "에테리얼 크리처는 에테르 차원 태생입니다. 에테르 차원의 기본 환경 효과를 견딜 수 있습니다."
  },
  {
    "id": "evolution",
    "name_ko": "진화",
    "name_en": "evolution",
    "type": "mechanic",
    "desc": "이 특성이 있는 재주는 당신 대신 에이돌론에게 영향을 주며, 대개 신체 능력을 더해 줍니다."
  },
  {
    "id": "exemplar",
    "name_ko": "이그젬플러",
    "name_en": "exemplar",
    "type": "mechanic",
    "desc": "이그젬플러 클래스의 능력을 나타냅니다."
  },
  {
    "id": "expandable",
    "name_ko": "확장 가능",
    "name_en": "expandable",
    "type": "mechanic",
    "desc": "확장 가능 특성이 있는 아이템은 활성화하면 정해진 크기로 커집니다. 따로 적혀 있지 않으면 이 공간은 당신에게 인접한 땅 위여야 하며, 아이템이 커질 빈 공간이 충분하지 않으면 활성화는 아무 효과도 없습니다. 효과가 끝나면 커진 아이템은 소모품이면 분해되고, 소모품이 아니면 원래 크기로 줄어듭니다."
  },
  {
    "id": "experiment",
    "name_ko": "실험",
    "name_en": "experiment",
    "type": "mechanic",
    "desc": "실험체 미확인 크리처는 연금술, 공학, 마법, 의식으로 의도적으로 개조되어 어느 정도 구조물의 요소를 지닙니다. 강력하지만 그 과정은 불안정하고 불완전합니다."
  },
  {
    "id": "exploration",
    "name_ko": "탐험",
    "name_en": "exploration",
    "type": "mechanic",
    "desc": "이 특성이 있는 활동은 한 턴보다 오래 걸리며, 보통 탐험 모드에서만 쓸 수 있습니다."
  },
  {
    "id": "extradimensional",
    "name_ko": "차원 외",
    "name_en": "extradimensional",
    "type": "mechanic",
    "desc": "이 효과나 아이템은 차원 외 공간을 만듭니다. 다른 차원 외 공간 안에 넣은 초차원 효과는 꺼낼 때까지 작동하지 않습니다."
  },
  {
    "id": "fatal",
    "name_ko": "필살",
    "name_en": "fatal",
    "type": "mechanic",
    "desc": "필살 특성에는 주사위 크기가 붙습니다. 치명타가 나면 무기 피해 주사위가 평소 크기 대신 그 크기로 커지고, 적힌 크기의 피해 주사위를 하나 더합니다."
  },
  {
    "id": "fatal-aim",
    "name_ko": "필살 조준",
    "name_en": "fatal-aim",
    "type": "mechanic",
    "desc": "이 무기의 개머리판을 한쪽 겨드랑이에 끼고, 다른 손에 무기나 방패 등 움직이고 자세를 잡아야 하는 것을 들지 않았다면 한 손으로 쏠 수 있습니다. 이렇게 해야 무기가 팔 밑에서 빠지지 않습니다. 그러나 두 손을 쓰면 필살 공격을 할 수 있습니다. 무기를 두 손으로 들면 적힌 피해 주사위의 필살 특성을 얻습니다. 쏠 수 있을 만큼 무기를 겨드랑이에 단단히 끼는 것은 한 손을 놓는 것보다 훨씬 까다로우므로, 두 쥐는 법을 바꾸려면 놓기나 재장전의 일부가 아니라 상호작용 행동을 써야 합니다."
  },
  {
    "id": "fetchling",
    "name_ko": "페츨링",
    "name_en": "fetchling",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 페츨링 혈통입니다. 페츨링은 원래 인간이었지만, 저승에서 여러 세대를 살며 모습이 바뀌었습니다."
  },
  {
    "id": "fey",
    "name_ko": "페이",
    "name_en": "fey",
    "type": "mechanic",
    "desc": "첫 세계의 크리처를 페이라 부릅니다."
  },
  {
    "id": "fiend",
    "name_ko": "악마",
    "name_en": "fiend",
    "type": "mechanic",
    "desc": "불경한 차원에서 왔거나 그곳과 깊이 이어진 크리처를 악마라 부릅니다. 악마는 외부 구체에 있는 차원들의 기본 환경 효과를 견딜 수 있습니다."
  },
  {
    "id": "figurehead",
    "name_ko": "선수상",
    "name_en": "figurehead",
    "type": "mechanic",
    "desc": "많은 배가 장식 조각으로 꾸며져 있지만, 대담한 선원들은 때로 배에 마법 선수상을 구해 답니다."
  },
  {
    "id": "finisher",
    "name_ko": "마무리",
    "name_en": "finisher",
    "type": "mechanic",
    "desc": "마무리는 화려하게 끝을 맺는 기술입니다. 마무리는 화려함이 있을 때만 쓸 수 있으며, 마무리를 쓰고 나면 즉시 화려함을 잃습니다. 마무리를 쓴 뒤에는 그 턴이 끝날 때까지 공격 특성이 있는 행동을 쓸 수 없습니다. 어떤 마무리 행동은 실패했을 때의 효과도 줍니다. 마무리가 성공하면 대신 실패 효과를 적용하기로 고를 수 있습니다."
  },
  {
    "id": "finite",
    "name_ko": "유한",
    "name_en": "finite",
    "type": "mechanic",
    "desc": "이 특성이 있는 차원은 공간이 한정되어 있습니다."
  },
  {
    "id": "fire",
    "name_ko": "화염",
    "name_en": "fire",
    "type": "mechanic",
    "desc": "화염 특성이 있는 효과는 화염 피해를 주거나, 불을 만들어 내거나 다룹니다. 불을 다루는 효과는 불이 없는 지역에서는 효과가 없습니다. 이 특성이 있는 크리처는 주로 불로 이루어졌거나 마법적 화염과 이어져 있습니다."
  },
  {
    "id": "fleshwarp",
    "name_ko": "플레시워프",
    "name_en": "fleshwarp",
    "type": "mechanic",
    "desc": "외부의 힘에 완전히 변형되어 이제는 독자적인 혈통이 된 인간형입니다."
  },
  {
    "id": "flexible",
    "name_ko": "유연",
    "name_en": "flexible",
    "type": "mechanic",
    "desc": "이 갑옷은 유연해서 대부분의 행동을 방해하지 않습니다. 곡예와 운동 판정에 갑옷 판정 페널티를 적용하지 않습니다."
  },
  {
    "id": "flourish",
    "name_ko": "과시",
    "name_en": "flourish",
    "type": "mechanic",
    "desc": "과시 특성이 있는 행동은 힘이 너무 많이 들어 자주 쓸 수 없는 특별한 기술입니다. 과시 특성이 있는 행동은 라운드마다 하나만 쓸 수 있습니다."
  },
  {
    "id": "focus",
    "name_ko": "포커스",
    "name_en": "focus",
    "type": "mechanic",
    "desc": "집중 주문은 학문 분야나 신격 같은 특정 근원에서 직접 얻는 특별한 주문입니다. 집중 주문은 주문 목록에서 고르는 것이 아니라 특별한 클래스 특성이나 재주로만 배울 수 있습니다. 또한 집중 주문은 집중 점수라는 특별한 점수 풀로 시전합니다. 주문 슬롯에 집중 주문을 준비하거나 주문 슬롯으로 집중 주문을 시전할 수 없고, 마찬가지로 집중 점수를 써서 집중 주문이 아닌 주문을 시전할 수도 없습니다."
  },
  {
    "id": "focused",
    "name_ko": "집중된",
    "name_en": "focused",
    "type": "mechanic",
    "desc": "이 특성이 있는 아이템은 집중 점수를 1점 더 줄 수 있습니다. 이 점수는 집중 점수 풀과 별개이며 풀의 상한에 포함되지 않습니다. 집중 점수 풀이 있을 때만 이 혜택을 받을 수 있고, 점수를 쓰는 방법에 제한이 있을 수 있습니다. 추가 포커스 아이템으로는 하루에 집중 점수를 1점보다 많이 얻을 수 없습니다."
  },
  {
    "id": "foldaway",
    "name_ko": "접이식",
    "name_en": "foldaway",
    "type": "mechanic",
    "desc": "이 방패는 안정성과 휴대를 위해 건틀릿에 붙은 작은 형태로 접힙니다. 상호작용 행동으로 방패를 펴거나 접을 수 있습니다. 펴져 있는 동안에는 그 손이 비어 있거나 그 손에 무기가 아닌 가벼운 부피의 물건을 들고 있으면 방패 들기를 할 수 있습니다. 방패가 펴져 있는 동안에는 그 손을 쓰는 데 방해가 됩니다. 그 손으로 물건을 들 수는 있지만, 무기를 들거나 두 손이 필요한 것을 다루거나 건틀릿으로 공격할 수는 없습니다. 접이식 방패는 안정성을 위해 건틀릿에 붙여야 합니다. 10분 동안 작업하고 DC 10 제작 판정에 성공하면 아이템에 붙일 수 있으며, 필요하면 이전 건틀릿에서 떼어 내는 시간도 여기에 포함됩니다. 건틀릿이 파괴되어도 접이식 방패는 대개 건질 수 있습니다. 접히는 구조라서 부착 무기를 붙일 수 없습니다."
  },
  {
    "id": "force",
    "name_ko": "역장",
    "name_en": "force",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 역장 피해를 주거나 순수한 마법 역장으로 된 물체를 만듭니다."
  },
  {
    "id": "forceful",
    "name_ko": "기세",
    "name_en": "forceful",
    "type": "mechanic",
    "desc": "이 무기는 기세가 붙을수록 위험해집니다. 자기 턴에 이 무기로 두 번 이상 공격하면, 두 번째 공격은 무기 피해 주사위 수만큼, 그 뒤의 공격은 무기 피해 주사위 수의 두 배만큼 피해에 상황 보너스를 받습니다."
  },
  {
    "id": "free-hand",
    "name_ko": "빈손",
    "name_en": "free-hand",
    "type": "mechanic",
    "desc": "이 무기는 대개 갑옷에 내장되어 있어 손을 차지하지 않습니다. 빈손 무기는 무장 해제당하지 않습니다. 빈손 무기가 감싼 손으로 다른 아이템을 들거나 조작 행동을 하는 등 손을 쓸 수 있습니다. 그 손에 무언가를 들고 있거나 달리 그 손을 쓰고 있으면 빈손 무기로 공격할 수 없습니다. 아무것도 들지 않고 손을 달리 쓰지 않을 때는 빈손이 필요한 능력과 그 손에 무기를 들고 있어야 하는 능력을 모두 쓸 수 있습니다. 손 하나에는 빈손 무기를 하나만 달 수 있습니다."
  },
  {
    "id": "fulu",
    "name_ko": "풀루",
    "name_en": "fulu",
    "type": "mechanic",
    "desc": "풀루는 갑옷, 방패, 무기, 크리처, 심지어 건물에도 붙일 수 있는 작은 종이 부적입니다. 어떤 풀루는 여러 장으로 이루어져 모두 붙여야 효과가 납니다. 일반 풀루는 붙이는 즉시 효과가 나지만, 풀루 부적은 활성화해야 효과가 납니다. 풀루는 활성화되면 정해진 지속 시간 동안 유지된 뒤 타 버립니다. 따로 적혀 있지 않으면 풀루는 만든 지 1년이 지나면 효력이 다해 평범한 종이로 돌아갑니다. 모든 풀루에는 풀루 특성과 소모품 특성이 있습니다. 또한 만든 이의 마법 전통에 따라 비전, 신성, 오컬트, 원시 중 하나의 전통 특성이 붙습니다. 예를 들어 사제가 만든 풀루에는 신성 특성이, 운명을 다루는 위치가 만든 풀루에는 오컬트 특성이 붙을 수 있습니다. 갑옷, 방패, 무기에 붙이는 등 부적과 비슷하게 작동하는 풀루에는 부적 특성도 붙습니다. 풀루마다 수치 블록에 붙일 수 있는 아이템이나 크리처의 종류가 적혀 있습니다. 풀루를 붙이거나 떼려면 풀루 붙이기 활동을 써야 하며, 풀루가 부적이기도 하면 대신 부적 붙이기 행동을 씁니다."
  },
  {
    "id": "fungus",
    "name_ko": "균류",
    "name_en": "fungus",
    "type": "mechanic",
    "desc": "균류 크리처에는 균류 특성이 있습니다. 이들은 일반 균류와 다릅니다."
  },
  {
    "id": "gadget",
    "name_ko": "가젯",
    "name_en": "gadget",
    "type": "mechanic",
    "desc": "가젯은 혁신적인 쓰임새를 지닌 소모성 기술 발명품입니다."
  },
  {
    "id": "ganzi",
    "name_ko": "간지",
    "name_en": "ganzi",
    "type": "mechanic",
    "desc": "프로티언처럼 마엘스트롬의 혼돈적 존재에게서 내려온 차원 혈손입니다."
  },
  {
    "id": "genie",
    "name_ko": "지니",
    "name_en": "genie",
    "type": "mechanic",
    "desc": "다양한 지니 계열은 원소 차원에서 높은 지위를 차지합니다. 강력한 마법 능력을 지닙니다."
  },
  {
    "id": "geniekin",
    "name_ko": "지니킨",
    "name_en": "geniekin",
    "type": "mechanic",
    "desc": "원소 차원의 존재에게서 내려온 차원 혈손을 아우르는 말입니다."
  },
  {
    "id": "ghoran",
    "name_ko": "고란",
    "name_en": "ghoran",
    "type": "mechanic",
    "desc": "씨앗에서 스스로를 되살려 오랜 삶을 이어 가는 지성 있는 식물 혈통입니다."
  },
  {
    "id": "ghost",
    "name_ko": "유령",
    "name_en": "ghost",
    "type": "mechanic",
    "desc": "비실체 언데드로 세상을 떠도는 길 잃은 영혼을 유령이라 부릅니다."
  },
  {
    "id": "ghoul",
    "name_ko": "구울",
    "name_en": "ghoul",
    "type": "mechanic",
    "desc": "구울은 살을 먹는 사악한 언데드 크리처입니다."
  },
  {
    "id": "ghul",
    "name_ko": "굴",
    "name_en": "ghul",
    "type": "mechanic",
    "desc": "원래 지니에게서 생겨난, 탐욕스럽고 게걸스러운 언데드입니다."
  },
  {
    "id": "giant",
    "name_ko": "거인",
    "name_en": "giant",
    "type": "mechanic",
    "desc": "거인은 거대한 인간형 크리처입니다."
  },
  {
    "id": "girtablilu",
    "name_ko": "기르타브릴루",
    "name_en": "girtablilu",
    "type": "mechanic",
    "desc": "기르타브릴루는 상체가 인간형이고 하체가 거대한 전갈입니다."
  },
  {
    "id": "gnoll",
    "name_ko": "콜로",
    "name_en": "gnoll",
    "type": "mechanic",
    "desc": "놀은 하이에나를 닮은 휴머노이드입니다."
  },
  {
    "id": "goloma",
    "name_ko": "골로마",
    "name_en": "goloma",
    "type": "mechanic",
    "desc": "수많은 눈을 지닌, 배타적인 인간형입니다."
  },
  {
    "id": "graft",
    "name_ko": "그래프트",
    "name_en": "graft",
    "type": "mechanic",
    "desc": "그래프트 특성이 있는 아이템은 숙주에 이식한 살아 있는 조직 표본입니다. 대상의 몸에 영구히 붙어, 그 크리처가 하루에 투자할 수 있는 아이템 수를 1 줄입니다. 이 제한을 나타내려고 모든 그래프트에는 투자 특성이 있습니다. 그래프트는 숙주가 투자를 거부할 수 없는 투자 아이템과 같습니다. 투자 아이템 한도가 이미 0으로 줄어든 크리처가 새 그래프트를 받으면 몸이 그래프트를 거부합니다. 완전히 이식된 그래프트는 따로 피해를 받지 않습니다. 그래프트가 숙주의 몸에서 잘려 나가면, 재생 주문처럼 팔다리나 장기를 다시 붙이는 효과로 다시 붙일 수 있습니다. 이식사는 이식할 때와 같은 과정으로 그래프트를 떼어 낼 수 있지만, 처음에 그래프트로 대체한 장기가 되돌아오는 것은 아닙니다. 그래프트는 숙주 밖에서 살아 있으려면 대개 연금술 탱크 같은 특별한 보관 환경이 필요합니다. 그래프트는 보통 이식사가 추가 수술, 변이 성장 등의 의료 처치를 하면 상급 형태로 개량할 수 있습니다."
  },
  {
    "id": "grapple",
    "name_ko": "붙잡기",
    "name_en": "grapple",
    "type": "mechanic",
    "desc": "빈손이 없어도 이 무기로 운동 기술을 써서 붙잡기를 할 수 있습니다. 이때 무기의 도달 거리를 쓰고(당신의 것과 다르다면), 무기의 명중 굴림 아이템 보너스를 운동 판정에 아이템 보너스로 더합니다. 이 무기로 붙잡는 판정에 대실패하면, 무기를 떨어뜨리고 대실패 대신 실패의 효과를 받을 수 있습니다."
  },
  {
    "id": "gremlin",
    "name_ko": "그렘린",
    "name_en": "gremlin",
    "type": "mechanic",
    "desc": "잔인하고 짓궂은 페이로, 그렘린은 우주의 삶에 적응했습니다."
  },
  {
    "id": "grimoire",
    "name_ko": "마도서",
    "name_en": "grimoire",
    "type": "mechanic",
    "desc": "주문서는 마법 사용자가 주문과 힘의 룬을 적어 두는 유용한 도구입니다. 대부분의 주문서는 양피지 위의 잉크에 불과하지만, 마도서는 안에 담긴 주문의 마법을 흡수했습니다. 지식 있는 주문시전자는 그 마법으로 주문을 강화할 수 있습니다."
  },
  {
    "id": "grioth",
    "name_ko": "그리오스",
    "name_en": "grioth",
    "type": "mechanic",
    "desc": "그리오스는 오컬트 힘을 다루고 우주의 어두운 진공에서도 살아갈 수 있는 박쥐 같은 외계 존재입니다. 암시야와 반향 위치 측정을 지닙니다."
  },
  {
    "id": "grippli",
    "name_ko": "트립키",
    "name_en": "grippli",
    "type": "mechanic",
    "desc": "그립플리는 개구리를 닮은 휴머노이드입니다."
  },
  {
    "id": "gunslinger",
    "name_ko": "건슬링거",
    "name_en": "gunslinger",
    "type": "mechanic",
    "desc": "건슬링거 클래스의 능력을 나타냅니다."
  },
  {
    "id": "hag",
    "name_ko": "해그",
    "name_en": "hag",
    "type": "mechanic",
    "desc": "이 사악한 주문시전자들은 마녀회를 이룹니다."
  },
  {
    "id": "hampering",
    "name_ko": "발 묶기",
    "name_en": "hampering",
    "type": "mechanic",
    "desc": "이 무기로 맞힌 뒤 상호작용 행동을 써서 대상의 모든 속도에 –10피트 상황 페널티를 줄 수 있습니다. 이 페널티는 대상이 이동 행동을 하거나, 당신의 다음 턴이 시작되거나, 당신이 이 무기로 공격하거나, 당신이 대상의 도달 거리 밖으로 나가는 것 중 먼저 일어나는 때에 끝납니다."
  },
  {
    "id": "harnessed",
    "name_ko": "하네스",
    "name_en": "harnessed",
    "type": "mechanic",
    "desc": "이 방패에는 마상 무기를 받치도록 설계된 특별한 받침이나 구멍이 있습니다."
  },
  {
    "id": "haunt",
    "name_ko": "귀신들린",
    "name_en": "haunt",
    "type": "mechanic",
    "desc": "이 특성이 있는 위험 요소는 영적인 메아리로, 대개 비극적으로 죽은 이의 것입니다. 귀신을 잠재우려면 보통 그 귀신이 끝내지 못한 일을 해결해야 합니다. 제대로 잠재우지 못한 귀신은 시간이 지나면 언제나 돌아옵니다."
  },
  {
    "id": "herald",
    "name_ko": "헤럴드",
    "name_en": "herald",
    "type": "mechanic",
    "desc": "거의 모든 신격에게는 헤럴드라 불리는 특정 대리자가 있습니다. 헤럴드는 신들만큼이나 모습과 능력이 다양합니다. 헤럴드 유형의 크리처는 언제나 고유합니다."
  },
  {
    "id": "hex",
    "name_ko": "주술",
    "name_en": "hex",
    "type": "mechanic",
    "desc": "주술은 후원자가 직접 관심을 기울이고 개입해서 일어나는 주문입니다. 후원자는 거듭 방해받는 것을 좋아하지 않으므로, 주술 특성이 있는 주문은 턴마다 하나만 시전할 수 있습니다. 두 번째 시도는 자동으로 실패하며, 후원자가 부름을 거절하면 대개 사역마가 불쾌한 듯 쉭쉭거립니다."
  },
  {
    "id": "hindering",
    "name_ko": "제약",
    "name_en": "hindering",
    "type": "mechanic",
    "desc": "이 갑옷은 너무 무겁고 거추장스러워 무슨 수를 써도 움직임이 느려집니다. 모든 속도에 –5 페널티를 받습니다(최소 속도 5피트). 이는 갑옷의 이동 속도 페널티와 별개로 더해지며, 근력이나 능력으로 갑옷의 이동 속도 페널티를 줄이거나 무시하더라도 적용됩니다."
  },
  {
    "id": "hobgoblin",
    "name_ko": "홉고블린",
    "name_en": "hobgoblin",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 키가 크고 군사적인 고블린류입니다. 홉고블린은 대개 암시야를 지닙니다."
  },
  {
    "id": "holy",
    "name_ko": "신성한",
    "name_en": "holy",
    "type": "mechanic",
    "desc": "신성한 특성이 있는 효과는 자비와 미덕의 강력한 마법적 힘과 이어져 있습니다. 불경한 크리처에게 더 강한 효과를 내는 경우가 많습니다. 이 특성이 있는 크리처는 신성한 대의에 깊이 헌신하며, 불경한 것에 약점이 있는 경우가 많습니다. 신성한 것에 약점이 있는 크리처가 신성한 아이템이나 효과를 쓰면 그 약점으로 피해를 받습니다."
  },
  {
    "id": "hryngar",
    "name_ko": "흐린가",
    "name_en": "hryngar",
    "type": "mechanic",
    "desc": "드워프의 지하 친족으로, 흐린가는 대개 암시야를 지니고 독에 저항하며 밝은 빛을 꺼립니다."
  },
  {
    "id": "humanoid",
    "name_ko": "인간형",
    "name_en": "humanoid",
    "type": "mechanic",
    "desc": "인간형 크리처는 인간처럼 생각하고 행동합니다. 대개 똑바로 서며 팔 둘, 다리 둘이 있습니다."
  },
  {
    "id": "ifrit",
    "name_ko": "이프리트",
    "name_en": "ifrit",
    "type": "mechanic",
    "desc": "화염의 차원 존재에게서 내려온 지니킨의 한 갈래입니다."
  },
  {
    "id": "ikon",
    "name_ko": "이콘",
    "name_en": "ikon",
    "type": "mechanic",
    "desc": "이콘 특성이 있는 아이템은 이그젬플러의 신성이 주거나 만든 특별한 아이템으로, 그 이그젬플러와 깊이 이어져 그 힘을 담는 성스러운 그릇이 될 수 있습니다. 1레벨에 이콘 셋을 얻습니다. 이콘마다 상시 내재 능력과 활성화하는 초월 능력이 있습니다. 이콘 특성이 있는 재주는 이콘 하나에 능력을 더 불어넣습니다. 이콘 특성이 있는 재주를 얻을 때마다 어느 이콘이 그 능력을 얻을지 고릅니다. 재주의 사용 요건을 충족하는 이콘이 여럿이면 그 재주를 여러 번 골라 다른 이콘에도 효과를 적용할 수 있습니다. 이런 재주에는 불어넣을 수 있는 이콘이 적혀 있으며, 한 이콘에 몇 개든 불어넣을 수 있습니다."
  },
  {
    "id": "impulse",
    "name_ko": "임펄스",
    "name_en": "impulse",
    "type": "mechanic",
    "desc": "키네티스트가 쓰는 주된 마법 행동을 충동이라 합니다. 충동은 키네틱 오라가 활성화되어 그 원소를 다루고 있고, 원소의 흐름을 빚을 빈손이 있을 때만 쓸 수 있습니다. 충동 특성은 다른 능력이 바꾸지 않는 한 그 행동에 집중 특성이 있다는 뜻입니다. 충동이 원소를 고르게 하면 다루고 있는 원소 중 아무것이나 고를 수 있고, 충동은 그 원소의 특성을 얻습니다."
  },
  {
    "id": "incarnate",
    "name_ko": "화신",
    "name_en": "incarnate",
    "type": "mechanic",
    "desc": "화신 특성이 있는 주문은 크리처를 소환하는 주문과 주제가 비슷하지만, 소환 특성이 있는 하수인을 불러내지는 않습니다. 대신 화신 크리처는 소환되면 주문 시전을 마칠 때 등장 행동을 합니다. 당신의 다음 턴이 끝날 때 화신 크리처는 한 걸음, 보폭, 또는 지닌 다른 이동 방식의 행동(등반, 굴착 등)을 한 뒤 퇴장 행동을 합니다. 그러면 주문이 끝납니다. 등장과 퇴장 행동의 구체적인 이름은 ‘등장’, ‘퇴장’ 뒤에 기울임체로 특성과 함께 적혀 있습니다. 화신 주문으로 소환한 크리처는 당신에게 이롭게 행동하고, 효과가 당신과 아군에게 가지 않도록 최대한 피하며, 요청을 들어줄 수도 있지만 결국 스스로 결정합니다. 주문에 화신이 결정한다고 적혀 있으면 GM이 화신의 행동을 정합니다. 여러 번 소환하다 보면 당신의 뜻대로 움직이는 경향이 강해질 수도 있습니다. 화신은 완전한 크리처가 아닙니다. 다른 행동을 할 수 없고, 마법 해제처럼 주문 효과를 대상으로 하거나 끝낼 수 있는 것이 아니면 타격, 주문, 다른 효과의 대상이 되거나 해를 입지 않습니다. 효과의 위치를 정할 때는 크기가 있지만 이동을 막지는 않습니다. 해당한다면 효과는 당신의 주문 DC와 주문 명중 굴림 수정치를 씁니다."
  },
  {
    "id": "incorporeal",
    "name_ko": "비실체",
    "name_en": "incorporeal",
    "type": "mechanic",
    "desc": "비실체 크리처나 물체에는 물리적 형태가 없습니다. 벽을 비롯한 단단한 물체를 통과할 수 있습니다. 물체 안에 있는 비실체 크리처는 물체 밖의 것을 인식하거나 공격하거나 상호작용할 수 없으며, 물체 안에서 턴을 시작하면 그 턴이 끝날 때까지 둔화 1이 됩니다. 실체 크리처와 비실체 크리처는 서로 통과할 수 있지만 서로의 공간에서 이동을 끝낼 수는 없습니다. 비실체 크리처는 물리적 크리처나 물체에 근력 기반 판정을 시도할 수 없고 무형인 것에만 시도할 수 있습니다. 단, 그 물체에 고스트 터치 속성 룬이 있으면 예외입니다. 마찬가지로 실체 크리처는 비실체 크리처나 물체에 근력 기반 판정을 시도할 수 없습니다. 비실체 크리처는 대개 질병, 독, 정밀 피해처럼 육체가 필요한 효과나 상태에 면역입니다. 또한 대개 모든 피해에 저항이 있으며(역장 피해, 영혼 피해, 고스트 터치 속성 룬이 있는 타격의 피해는 제외), 마법이 아닌 피해에는 저항이 두 배입니다."
  },
  {
    "id": "inevitable",
    "name_ko": "필연",
    "name_en": "inevitable",
    "type": "mechanic",
    "desc": "액시오마이트가 만든 구조물 에온입니다. 인에비터블은 종류마다 특정 임무에 헌신합니다. 대부분의 인에비터블은 혼돈 피해에 약점이 있습니다."
  },
  {
    "id": "infused",
    "name_ko": "주입된",
    "name_en": "infused",
    "type": "mechanic",
    "desc": "주입된 특성이 있는 연금술 아이템은 효력을 잃기까지 시간이 정해져 있습니다. 주입된 연금술 아이템의 영구적이지 않은 효과는, 느리게 퍼지는 독 같은 고통을 빼면 다음 매일 준비 때 모두 끝납니다."
  },
  {
    "id": "infusion",
    "name_ko": "주입",
    "name_en": "infusion",
    "type": "mechanic",
    "desc": "주입 특성이 있는 행동은 키네티스트의 충동을 손봅니다. 주입 행동은 바꾸려는 충동 행동 바로 앞에 써야 합니다. 바로 다음에 충동 행동이 아닌 다른 행동(자유 행동과 반응 포함)을 쓰면 주입 행동의 혜택은 사라집니다. 주입 행동이 더하는 추가 효과는 주입 행동 자체가 아니라 충동 효과의 일부입니다."
  },
  {
    "id": "ingested",
    "name_ko": "섭취",
    "name_en": "ingested",
    "type": "mechanic",
    "desc": "섭취 독은 살아 있는 크리처가 먹을 음식이나 음료에 섞거나 크리처의 입에 직접 넣어서 활성화합니다. 크리처는 그 독이나 독을 섞은 음식이나 음료를 먹을 때 내성 굴림을 시도합니다. 섭취 독의 잠복 시간은 대개 1분에서 1일 사이입니다."
  },
  {
    "id": "inhaled",
    "name_ko": "흡입",
    "name_en": "inhaled",
    "type": "mechanic",
    "desc": "흡입 독은 용기에서 풀어놓아 활성화합니다. 풀어놓은 독은 10피트 정육면체를 채우는 구름이 되어 1분 동안 또는 강한 바람이 흩어 버릴 때까지 남습니다. 이 구름에 들어오는 크리처는 모두 독에 노출되어 내성 굴림을 시도해야 합니다. 구름에 들어가기 전에 독을 알아챈 크리처는 행동 하나를 써서 숨을 참고 1라운드 동안 내성 굴림에 +2 상황 보너스를 받을 수 있습니다."
  },
  {
    "id": "injection",
    "name_ko": "주입",
    "name_en": "injection",
    "type": "mechanic",
    "desc": "이 무기에는 상처 독을 채울 수 있습니다. 이 무기로 공격에 성공한 직후 상호작용 행동 하나로 장전된 독을 대상에게 주입할 수 있습니다. 무기에 새 물질을 다시 채우려면 상호작용 행동 3번과 두 손이 필요합니다."
  },
  {
    "id": "inscribed",
    "name_ko": "새김",
    "name_en": "inscribed",
    "type": "mechanic",
    "desc": "이 갑옷이나 방패는 두루마리 제작과 같은 방법으로 마법 상징을 새길 수 있도록 처리되었습니다. 새겨진 장비에는 두루마리 하나를 새겨 둘 수 있습니다. 두루마리를 활성화하려면 빈손이 필요하지만, 상호작용으로 꺼낼 필요는 없습니다. 마법을 활성화해 갑옷에 담긴 두루마리를 지울 수도 있습니다. 이미 두루마리가 새겨져 있거나 갑옷이 파손된 상태에서는 새 두루마리를 새길 수 없습니다."
  },
  {
    "id": "intelligent",
    "name_ko": "지성체",
    "name_en": "intelligent",
    "type": "mechanic",
    "desc": "이 특성이 있는 아이템은 지능이 있어 자기만의 의지와 성격, 그리고 대부분의 아이템에 없는 여러 수치를 지닙니다. 지능 있는 아이템은 일반적인 방법으로 제작할 수 없으며 언제나 희귀하거나 고유합니다."
  },
  {
    "id": "inventor",
    "name_ko": "발명가",
    "name_en": "inventor",
    "type": "mechanic",
    "desc": "발명가 클래스의 능력을 나타냅니다."
  },
  {
    "id": "invested",
    "name_ko": "투자",
    "name_en": "invested",
    "type": "mechanic",
    "desc": "캐릭터는 투자 특성이 있는 마법 아이템을 10개까지만 투자할 수 있습니다. 투자하지 않은 아이템은 마법 효과가 하나도 적용되지 않고 활성화할 수도 없지만, 물리적인 아이템을 착용하는 평범한 혜택(모자가 비를 막아 주는 것 등)은 여전히 얻습니다."
  },
  {
    "id": "investigator",
    "name_ko": "조사자",
    "name_en": "investigator",
    "type": "mechanic",
    "desc": "조사자 클래스의 능력을 나타냅니다."
  },
  {
    "id": "jousting",
    "name_ko": "마상",
    "name_en": "jousting",
    "type": "mechanic",
    "desc": "이 무기는 마구 같은 수단과 함께 말 위에서 싸우기에 알맞습니다. 탈것에 탄 채로 공격 직전 행동에서 10피트 이상 움직였다면, 그 공격의 피해에 무기 피해 주사위 수만큼 상황 보너스를 더합니다. 또한 탈것에 타고 있는 동안에는 이 무기를 한 손으로 들 수 있으며, 피해 주사위가 적힌 값으로 바뀝니다."
  },
  {
    "id": "kami",
    "name_ko": "카미",
    "name_en": "kami",
    "type": "mechanic",
    "desc": "카미는 특정 물건이나 장소와 결속한 물질계의 영혼입니다."
  },
  {
    "id": "kashrishi",
    "name_ko": "카쉬리시",
    "name_en": "kashrishi",
    "type": "mechanic",
    "desc": "독특한 수정 뿔과 타고난 사이킥 능력을 지닌 다부진 혈통입니다."
  },
  {
    "id": "kickback",
    "name_ko": "킥백",
    "name_en": "kickback",
    "type": "mechanic",
    "desc": "킥백 무기는 위력이 크고 다루기 어렵습니다. 킥백 무기는 모든 공격에 피해 1을 추가로 줍니다. 킥백 무기를 쏘면 명중 굴림에 –2 상황 페널티를 받지만, 근력 수정치가 +2 이상인 캐릭터는 이 페널티를 무시합니다. 킥백 무기에 안정 장치를 달면 이 페널티를 줄이거나 없앨 수 있습니다."
  },
  {
    "id": "kineticist",
    "name_ko": "키네티스트",
    "name_en": "kineticist",
    "type": "mechanic",
    "desc": "키네티스트 클래스의 능력을 나타냅니다."
  },
  {
    "id": "kitsune",
    "name_ko": "키츠네",
    "name_en": "kitsune",
    "type": "mechanic",
    "desc": "본모습이 여우를 닮은, 모습을 바꾸는 인간형입니다."
  },
  {
    "id": "kobold",
    "name_ko": "코볼트",
    "name_en": "kobold",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 코볼트 혈통입니다. 코볼트는 파충류 인간형으로, 대개 소형이며 보통 암시야를 지닙니다."
  },
  {
    "id": "kovintus",
    "name_ko": "코빈투스",
    "name_en": "kovintus",
    "type": "mechanic",
    "desc": "지술에 타고난 재능이 있는 은둔하는 인간형으로, 코빈투스는 자연과 마법 모두와 본질적으로 이어져 있습니다."
  },
  {
    "id": "laminar",
    "name_ko": "박막",
    "name_en": "laminar",
    "type": "mechanic",
    "desc": "이 갑옷은 겹겹의 판으로 이루어져 파손되어도 큰 문제가 되지 않습니다. 이 갑옷이 파손되었을 때 AC의 상태 페널티는 평갑이면 -1, 중갑이면 -2이고, 경갑이면 페널티가 없습니다."
  },
  {
    "id": "launching",
    "name_ko": "발사",
    "name_en": "launching",
    "type": "mechanic",
    "desc": "이 방패 안의 장치로 투사체를 쏠 수 있어, 방패가 원거리 무기 구실도 합니다. 특성에 ‘발사 다트’처럼 무기의 종류가 적혀 있습니다. 발사기로 타격하려면 평소와 같은 수의 손이 필요하지만, 방패를 든 손도 그 수에 포함되므로 한 손 원거리 무기라면 손 하나만 있으면 됩니다. 재장전에는 평소와 같은 수의 상호작용 행동(최소 1행동)이 필요하며, 방패를 든 손으로는 재장전할 수 없습니다."
  },
  {
    "id": "leshy",
    "name_ko": "레시",
    "name_en": "leshy",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 레시 혈통입니다. 인간형 모습을 한 작은 식물 또는 균류 크리처입니다."
  },
  {
    "id": "lineage",
    "name_ko": "계보",
    "name_en": "lineage",
    "type": "mechanic",
    "desc": "이 특성이 있는 재주는 캐릭터가 특정 종류의 크리처의 후손임을 나타냅니다. 혈통 재주는 하나만 가질 수 있습니다. 혈통 재주는 1레벨에만 고를 수 있으며, 재훈련으로 얻거나 바꿀 수 없습니다."
  },
  {
    "id": "linguistic",
    "name_ko": "언어",
    "name_en": "linguistic",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 언어 이해에 달려 있습니다. 크리처를 대상으로 하는 언어 효과는 대상이 당신이 쓰는 언어를 이해할 때만 작동합니다."
  },
  {
    "id": "litany",
    "name_ko": "연도",
    "name_en": "litany",
    "type": "mechanic",
    "desc": "리타니는 주로 챔피언이 쓰는 특별한 헌신 주문으로, 행동 하나가 들며 대개 다른 리타니에 일시적인 면역을 줍니다."
  },
  {
    "id": "lizardfolk",
    "name_ko": "리자드포크",
    "name_en": "lizardfolk",
    "type": "mechanic",
    "desc": "리자드포크는 파충류 인간형의 한 계열입니다. 이룩시라고도 불리는 이 파충류 인간형은 적응력이 매우 뛰어나고 참을성이 많습니다."
  },
  {
    "id": "lozenge",
    "name_ko": "알약",
    "name_en": "lozenge",
    "type": "mechanic",
    "desc": "연금술 로젠지는 입에 넣어 활성화합니다. 입안에 머물며 천천히 녹아 재료를 조금씩 내보냅니다. 로젠지를 깨물어 부가 효과를 낼 수 있으며, 여기에 드는 행동은 아이템에 적혀 있습니다. 부가 효과가 끝나는 즉시 로젠지는 다 쓰이고 당신이 받던 혜택도 끝납니다. 로젠지를 입에 문 채로 엘릭서, 물약, 음료를 마실 수 있지만, 한 번에 로젠지 하나의 혜택만 받을 수 있습니다. 로젠지 두 개를 동시에 입에 넣으면 둘 다 효력을 잃습니다. 행동 하나로 로젠지를 뱉어 효과를 끝내고 효력을 없앨 수도 있습니다. 로젠지는 연금술 재료 때문에 녹으므로 침이 없어도 대개 작동합니다."
  },
  {
    "id": "maftet",
    "name_ko": "마프테트",
    "name_en": "maftet",
    "type": "mechanic",
    "desc": "마프테트는 상체가 인간형이고 하체는 사자이며 매 같은 날개가 있습니다."
  },
  {
    "id": "magical",
    "name_ko": "마법",
    "name_en": "magical",
    "type": "mechanic",
    "desc": "마법 특성이 있는 것은 특정 마법 전통에 묶이지 않은 마법 에너지가 깃들어 있습니다. 어떤 아이템이나 효과는 특정 마법 전통과 깊이 이어져 있습니다. 이런 경우 아이템에는 마법 특성 대신 비전, 신성, 오컬트, 원시 특성이 붙습니다. 이 특성 중 어느 것이든 아이템이 마법이라는 뜻입니다."
  },
  {
    "id": "magus",
    "name_ko": "메이거스",
    "name_en": "magus",
    "type": "mechanic",
    "desc": "메이거스 클래스의 능력을 나타냅니다."
  },
  {
    "id": "mechanical",
    "name_ko": "기계",
    "name_en": "mechanical",
    "type": "mechanic",
    "desc": "이 특성이 있는 위험 요소는 만들어진 물리적 물체입니다."
  },
  {
    "id": "merfolk",
    "name_ko": "머포크",
    "name_en": "merfolk",
    "type": "mechanic",
    "desc": "상체는 인간과 비슷하고 하체는 물고기와 비슷한 수생 인간형입니다."
  },
  {
    "id": "metal",
    "name_ko": "금속",
    "name_en": "metal",
    "type": "mechanic",
    "desc": "금속 특성이 있는 효과는 금속을 만들어 내거나 다룹니다. 금속을 다루는 효과는 금속이 없는 지역에서는 효과가 없습니다. 이 특성이 있는 크리처는 주로 금속으로 이루어졌거나 마법적 금속과 이어져 있습니다."
  },
  {
    "id": "mindless",
    "name_ko": "무지성",
    "name_en": "mindless",
    "type": "mechanic",
    "desc": "무지성 크리처는 정신 능력치가 프로그래밍되었거나 원시적입니다. 정신 수정치가 대부분 또는 모두 -5입니다. 모든 정신 효과에 면역입니다."
  },
  {
    "id": "mindshift",
    "name_ko": "정신 전환",
    "name_en": "mindshift",
    "type": "mechanic",
    "desc": "이 특성이 있는 행동은 언제나 정신의 순수한 힘을 쓰도록 바꿀 수 있습니다. 이 행동을 할 때 주는 피해를 모두 정신 피해로 바꾸고, 정신 특성을 주고, 요구하는 내성 굴림을 의지 내성으로 바꾸기로 고를 수 있습니다. 그러면 더는 주지 않는 피해 유형과 같은 특성은 모두 잃습니다."
  },
  {
    "id": "minotaur",
    "name_ko": "미노타우로스",
    "name_en": "minotaur",
    "type": "mechanic",
    "desc": "미노타우로스는 뿔 달린 소의 모습을 한 인간형으로, 미로와 수수께끼에 통달했습니다."
  },
  {
    "id": "misfortune",
    "name_ko": "불운",
    "name_en": "misfortune",
    "type": "mechanic",
    "desc": "불운 효과는 주사위를 굴리는 방식을 불리하게 바꿉니다. 굴림 하나에 불운 효과는 둘 이상 적용되지 않습니다. 여러 불운 효과가 적용된다면 GM이 더 나쁜 쪽을 정해 적용합니다. 행운 효과와 불운 효과가 같은 굴림에 적용되면 둘이 서로 상쇄되어 평소대로 굴립니다."
  },
  {
    "id": "missive",
    "name_ko": "서신",
    "name_en": "missive",
    "type": "mechanic",
    "desc": "서신은 활성화하기 전에 제작하고 글을 써야 하는 마법 문구류입니다. 모든 서신에는 서신 특성과 소모품 특성이 있습니다. 서신은 대개 종이, 양피지, 독피지로 만들지만, 글씨를 쓰거나 돋을새김할 수 있는 얇고 휴대 가능한 재료라면 무엇으로든 만들 수 있습니다. 제작한 서신은 메시지를 써서 마법을 완성할 때까지 빈 종이입니다."
  },
  {
    "id": "modification",
    "name_ko": "개조",
    "name_en": "modification",
    "type": "mechanic",
    "desc": "이 특성이 있는 재주는 혁신의 구조를 바꿉니다. 재구성 클래스 특성이 있으면 이런 재주를 더 쉽게 재훈련할 수 있습니다."
  },
  {
    "id": "modular",
    "name_ko": "모듈형 (타격, 관통, 참격)",
    "name_en": "modular",
    "type": "mechanic",
    "desc": "이 무기에는 상호작용 행동으로 바꿀 수 있는 여러 형태가 있습니다. 보통 모듈형 무기의 형태를 바꾸면 다른 유형의 피해를 줄 수 있으며(‘모듈형 B, P 또는 S’처럼 특성에 적혀 있습니다), 무기 설명에 더 복잡한 형태가 적혀 있을 수도 있습니다."
  },
  {
    "id": "monitor",
    "name_ko": "주시자",
    "name_en": "monitor",
    "type": "mechanic",
    "desc": "액시스, 뼈의 들판, 마엘스트롬에서 왔거나 그곳과 깊이 이어진 크리처를 주시자라 부릅니다. 주시자는 외부 구체에 있는 차원들의 기본 환경 효과를 견딜 수 있습니다."
  },
  {
    "id": "monk",
    "name_ko": "몽크",
    "name_en": "monk",
    "type": "mechanic",
    "desc": "이 특성이 있는 능력은 몽크 클래스의 것입니다. 이 특성이 있는 무기는 주로 몽크가 씁니다."
  },
  {
    "id": "morlock",
    "name_ko": "몰록",
    "name_en": "morlock",
    "type": "mechanic",
    "desc": "몰록은 창백한 피부로 지하에 사는 인간형 계열로, 여러 세대 전에는 평범한 인간이었습니다."
  },
  {
    "id": "morph",
    "name_ko": "변형",
    "name_en": "morph",
    "type": "mechanic",
    "desc": "크리처의 형태를 조금 바꾸는 효과에는 변형 특성이 있습니다. 변형 효과가 특별히 주는 타격은 마법입니다. 여러 변형 주문의 영향을 동시에 받을 수 있지만, 같은 신체 부위를 두 번 이상 변형하면 두 번째 변형 효과가 첫 번째를 상쇄하려 시도합니다(변이 특성에 설명된 두 변이 효과와 같은 방식). 변이되었을 때 변이 효과가 변형 효과를 무효로 하거나 덮어쓰면 변형 효과가 끝날 수도 있습니다. 어떤 변형 효과를 함께 쓸 수 있고 없는지는 GM이 정합니다."
  },
  {
    "id": "mortic",
    "name_ko": "모틱",
    "name_en": "mortic",
    "type": "mechanic",
    "desc": "모틱은 언데드와 깊이 이어진 살아 있는 인간형입니다. 암시야와 부정 치유를 지니고 성스러운 땅에 취약하며, 숨을 참아 언데드가 될 수 있습니다."
  },
  {
    "id": "mounted",
    "name_ko": "거치",
    "name_en": "mounted",
    "type": "mechanic",
    "desc": "고정식 공성 무기는 일정한 크기와 공간을 차지하며, 대개 공격받을 수 있도록 수치가 있습니다. 대규모 전쟁에 씁니다."
  },
  {
    "id": "multiclass",
    "name_ko": "멀티클래스",
    "name_en": "multiclass",
    "type": "mechanic",
    "desc": "멀티클래스 특성이 있는 아키타입은 다른 클래스의 전문 분야로 훈련을 넓히는 것을 나타냅니다. 같은 이름의 클래스라면 그 멀티클래스 아키타입의 헌신 재주를 고를 수 없습니다."
  },
  {
    "id": "mummy",
    "name_ko": "미라",
    "name_en": "mummy",
    "type": "mechanic",
    "desc": "미라는 보존된 시체로 만든 언데드 크리처입니다."
  },
  {
    "id": "munavri",
    "name_ko": "무나브리",
    "name_en": "munavri",
    "type": "mechanic",
    "desc": "암흑지대에 사는 우호적인 인간형으로, 무나브리는 강력한 염동력과 사이킥 능력을 지닙니다."
  },
  {
    "id": "mutagen",
    "name_ko": "혈청",
    "name_en": "mutagen",
    "type": "mechanic",
    "desc": "혈청 특성이 있는 엘릭서는 대상의 몸을 일시적으로 변화시키고 정신을 바꿉니다. 혈청은 언제나 이로운 효과 하나 이상과 해로운 효과 하나 이상을 함께 줍니다. 혈청은 변이 효과이므로 한 번에 하나의 혜택만 받을 수 있습니다."
  },
  {
    "id": "mutant",
    "name_ko": "돌연변이",
    "name_en": "mutant",
    "type": "mechanic",
    "desc": "이 괴물은 돌연변이를 일으키거나 진화하여 특이한 장점이나 단점, 또는 둘 다를 지녔습니다."
  },
  {
    "id": "mythic",
    "name_ko": "신화",
    "name_en": "mythic",
    "type": "mechanic",
    "desc": "이 특성이 있는 선택지는 신화의 힘을 주거나 씁니다. 신화 특성이 있는 재주는 신화 캐릭터, 대개 신화 부름이 있는 캐릭터만 고를 수 있습니다. 신화 특성이 있는 몬스터는 신화 점수 풀을 쓸 수 있으며 같은 레벨의 크리처 가운데 특히 강합니다. 많은 신화 몬스터가 신화가 아닌 크리처와 무기의 공격에 저항하거나 완전히 면역입니다. 신화 특성이 있는 주문은 시전하려면 신화 점수 1점을 써야 하고, 신화 특성이 있는 아이템은 활성화 능력을 쓰려면 신화 점수 1점을 써야 합니다. 신화 특성이 있는 무기는 신화 몬스터의 저항과 면역을 뚫습니다."
  },
  {
    "id": "nagaji",
    "name_ko": "나가지",
    "name_en": "nagaji",
    "type": "mechanic",
    "desc": "파충류의 특징과 뱀의 머리를 지닌 전통주의 혈통입니다."
  },
  {
    "id": "nightmare",
    "name_ko": "악몽",
    "name_en": "nightmare",
    "type": "mechanic",
    "desc": "악몽 위험 요소는 렝에만 있습니다. 여러모로 귀신과 비슷하며, 퇴마로 해제하려는 시도가 소용없다는 것을 알게 될 때까지 희생자는 무서운 진실을 깨닫지 못할 수도 있습니다."
  },
  {
    "id": "nindoru",
    "name_ko": "닌도루",
    "name_en": "nindoru",
    "type": "mechanic",
    "desc": "닌도루는 환생하는 영혼의 순환이 타락한 데서 생겨나 우주에서 사는 불경한 악마입니다. 겉모습에 언데드처럼 보이는 요소가 있는 경우가 많지만 실제로는 살아 있는 존재입니다. 대부분의 닌도루는 암시야를 지니고, 죽음 효과에 면역이며, 은에 약점이 있고, 생각으로 물체나 크리처를 만들어 내는 힘이 있습니다."
  },
  {
    "id": "noisy",
    "name_ko": "시끄러운",
    "name_en": "noisy",
    "type": "mechanic",
    "desc": "이 갑옷은 소리가 커서 주의 회피 탐험 활동을 할 때 다른 이에게 존재를 들키기 쉽습니다. 요구 근력을 충족해도 갑옷 판정 페널티가 은신 판정에 적용됩니다."
  },
  {
    "id": "nonlethal",
    "name_ko": "비살상",
    "name_en": "nonlethal",
    "type": "mechanic",
    "desc": "이 무기의 공격은 비살상으로, 크리처를 죽이는 대신 기절시키는 데 씁니다. 비살상 무기로 –2 상황 페널티를 받고 살상 공격을 할 수 있습니다."
  },
  {
    "id": "nymph",
    "name_ko": "님프",
    "name_en": "nymph",
    "type": "mechanic",
    "desc": "아름다운 페이 크리처 계열로, 자연의 장소와 깊이 이어져 있습니다."
  },
  {
    "id": "oath",
    "name_ko": "서약",
    "name_en": "oath",
    "type": "mechanic",
    "desc": "맹세는 당신의 규율에 계율를 하나 더합니다. 이 특성이 있는 재주는 보통 하나만 가질 수 있습니다."
  },
  {
    "id": "oil",
    "name_ko": "기름",
    "name_en": "oil",
    "type": "mechanic",
    "desc": "기름은 마법 젤, 연고, 반죽, 고약으로, 대개 물체에 바르며 바르는 과정에서 다 쓰입니다."
  },
  {
    "id": "olfactory",
    "name_ko": "후각",
    "name_en": "olfactory",
    "type": "mechanic",
    "desc": "후각 효과는 냄새를 맡을 수 있는 크리처에게만 영향을 줍니다. 이는 GM이 정한 효과의 후각 부분에만 적용됩니다."
  },
  {
    "id": "oni",
    "name_ko": "오니",
    "name_en": "oni",
    "type": "mechanic",
    "desc": "오니는 원래 카미였던, 모습을 바꾸는 잔혹한 거인 계열입니다."
  },
  {
    "id": "ooze",
    "name_ko": "점액체",
    "name_en": "ooze",
    "type": "mechanic",
    "desc": "점액체는 몸의 구조가 단순한 크리처입니다. 정신 수정치가 낮고 정신 효과와 정밀 피해에 면역인 경우가 많습니다."
  },
  {
    "id": "oracle",
    "name_ko": "오라클",
    "name_en": "oracle",
    "type": "mechanic",
    "desc": "오라클 클래스의 능력을 나타냅니다."
  },
  {
    "id": "oread",
    "name_ko": "오레드",
    "name_en": "oread",
    "type": "mechanic",
    "desc": "대지의 차원 존재에게서 내려온 지니킨의 한 갈래입니다."
  },
  {
    "id": "overflow",
    "name_ko": "범람",
    "name_en": "overflow",
    "type": "mechanic",
    "desc": "강력한 충동은 키네틱 관문의 에너지를 일시적으로 과하게 끌어씁니다. 오버플로 특성이 있는 충동을 쓰면 키네틱 오라가 비활성화되며, 다시 활성화해야(대개 원소 흘려보내기로) 합니다. 원소를 이렇게 심하게 소진하는 것은 부담이 크므로, 키네틱 관문을 다시 활성화하더라도 오버플로 충동은 라운드마다 하나만 쓸 수 있습니다."
  },
  {
    "id": "paaridar",
    "name_ko": "파아리다르",
    "name_en": "paaridar",
    "type": "mechanic",
    "desc": "파리다르는 타락한 마법 의식으로 강력한 짐승의 신체적 특징과 능력을 얻은 인간형입니다."
  },
  {
    "id": "palinthanos",
    "name_ko": "팔린타노스",
    "name_en": "palinthanos",
    "type": "mechanic",
    "desc": "신들의 비 같은 우주적 사건이 존재하는 모든 것을 뒤흔들면, 그 충격파로 영혼의 강이 아주 잠깐 말 그대로 거꾸로 흐르기도 합니다. 원치 않게 혼란 속에서 멀리 밀려난 영혼은 시간을 거슬러 죽음을 겪는 고통을 맛볼 수 있습니다. 이런 영혼 일부는 흐름이 정상으로 돌아오면 강으로 다시 들어가지만, 산 자의 비유적인 강가에 남겨진 영혼은 팔린타노스가 될 수 있습니다. 팔린타노스는 거꾸로 맞은 죽음에서 태어난 강력한 언데드로, 정해진 대로 강으로 추방될 때까지 헛되이 발버둥 칩니다."
  },
  {
    "id": "parry",
    "name_ko": "튕겨내기",
    "name_en": "parry",
    "type": "mechanic",
    "desc": "이 무기로 공격을 막아 방어할 수 있습니다. 이 무기를 들고 있고 그 숙련도가 숙련 이상이면, 행동 하나를 써서 무기를 방어 자세로 두고 다음 턴 시작까지 AC에 +1 상황 보너스를 받을 수 있습니다."
  },
  {
    "id": "persona-flirt",
    "name_ko": "페르소나: 유혹자",
    "name_en": "persona-flirt",
    "type": "mechanic",
    "desc": "대중은 당신을 무리에서 가장 낭만적인 사람으로 봅니다. 외모로 살아가며 일행에 아무것도 보태지 않는 유혹자나 허울뿐인 사람으로 여겨질 수도 있습니다."
  },
  {
    "id": "persona-guardian",
    "name_ko": "페르소나: 수호자",
    "name_en": "persona-guardian",
    "type": "mechanic",
    "desc": "대중은 당신을 무리의 치유자이자 보호자로 봅니다. 하지만 ‘진정한 영웅’이 되기에는 마음이 너무 여리고 소심하다고 여기는 이도 있습니다."
  },
  {
    "id": "persona-leader",
    "name_ko": "페르소나: 지도자",
    "name_en": "persona-leader",
    "type": "mechanic",
    "desc": "대중은 당신을 무리의 지도자로 봅니다. 하지만 너무 성급하거나 심지어 거만하다고 여기는 이도 있습니다."
  },
  {
    "id": "persona-scholar",
    "name_ko": "페르소나: 학자",
    "name_en": "persona-scholar",
    "type": "mechanic",
    "desc": "대중은 당신을 무리의 해결사이자 두뇌로 봅니다. 하지만 오만하거나 몸 쓰는 일은 못한다고 여기는 이도 있습니다."
  },
  {
    "id": "persona-scoundrel",
    "name_ko": "페르소나: 불량배",
    "name_en": "persona-scoundrel",
    "type": "mechanic",
    "desc": "대중은 당신을 꺼림칙하지만 필요한 일을 해치우는 무리의 ‘나쁜 녀석’으로 확신합니다. 때로는 범죄자나 일행을 배신할지도 모르는 사람으로 여겨지기도 합니다."
  },
  {
    "id": "persona-underdog",
    "name_ko": "페르소나: 언더독",
    "name_en": "persona-underdog",
    "type": "mechanic",
    "desc": "대중은 당신을 ‘물 밖의 물고기’, 즉 어쩌다 무리에 휩쓸렸지만 그래도 승리를 거두는 사람으로 봅니다. 때로는 약한 고리나 패배자로 여겨지기도 합니다."
  },
  {
    "id": "persona-warrior",
    "name_ko": "페르소나: 전사",
    "name_en": "persona-warrior",
    "type": "mechanic",
    "desc": "대중은 당신을 무리의 완력 담당, 싸움에 뛰어난 사람으로 믿습니다. 하지만 때로는 잔인하거나 무례하거나 심지어 불량배로 여겨지기도 합니다."
  },
  {
    "id": "persona-wildcard",
    "name_ko": "페르소나: 와일드카드",
    "name_en": "persona-wildcard",
    "type": "mechanic",
    "desc": "대중은 당신을 무리에 엉뚱함, 기발한 발상, 웃음을 가져오는 사람으로 봅니다. 하지만 이 평판은 양날의 검이라, 당신을 골칫거리나 믿을 수 없는 사람으로 여기는 이도 있습니다."
  },
  {
    "id": "phantom",
    "name_ko": "팬텀",
    "name_en": "phantom",
    "type": "mechanic",
    "desc": "팬텀은 심판받기 전에 에테르 차원에서 영혼의 강을 벗어난 영혼입니다. 대개 죽기 전 삶의 기억을 간직하지만 언데드는 아닙니다."
  },
  {
    "id": "plant",
    "name_ko": "식물",
    "name_en": "plant",
    "type": "mechanic",
    "desc": "식물성 크리처에는 식물 특성이 있습니다. 이들은 일반 식물과 다릅니다. 이 특성이 있는 마법 효과는 식물이나 식물성 물질을 어떤 식으로든 다루거나 만들어 냅니다. 식물을 다루는 효과는 식물이 없는 지역에서는 효과가 없습니다."
  },
  {
    "id": "polymorph",
    "name_ko": "변이",
    "name_en": "polymorph",
    "type": "mechanic",
    "desc": "이 효과는 대상을 완전히 새로운 형태로 바꿉니다. 대상은 한 번에 변이 효과 하나만 받을 수 있습니다. 다른 변이 효과를 받으면 두 번째 효과가 첫 번째를 상쇄하려 시도합니다. 성공하면 두 번째 효과가 적용되고, 실패하면 그 주문은 대상에게 효과가 없습니다. 변이 효과가 주는 타격은 모두 마법입니다. 따로 적혀 있지 않으면 변이 주문으로 특정 개인의 모습을 취할 수는 없습니다. 변이 주문으로 전투 형태를 취하면 그 특별한 수치는 상황 보너스, 상태 보너스, 페널티로만 조정됩니다. 따로 적혀 있지 않으면 전투 형태에서는 주문을 시전하거나 말하거나 손이 필요한 조작 행동 대부분을 할 수 없습니다(행동을 쓸 수 있는지 애매하면 GM이 정합니다). 장비는 몸에 흡수되어, 장비의 상시 능력은 계속 작동하지만 아이템을 활성화할 수는 없습니다. 원래 속도를 잃고 전투 형태의 속도를 얻습니다. 변이 효과로 몸이 커진다면 커질 공간이 있어야 하며, 없으면 효과가 방해받습니다."
  },
  {
    "id": "ponderous",
    "name_ko": "육중",
    "name_en": "ponderous",
    "type": "mechanic",
    "desc": "이 갑옷에는 움직이는 부품 같은 복잡한 구조가 있어 착용자의 첫 반응이 늦어집니다. 이 갑옷을 입고 있는 동안 우선권 굴림에 –1 아이템 페널티를 받습니다. 갑옷의 요구 근력을 충족하지 못하면, 갑옷 판정 페널티가 더 나쁠 경우 이 페널티가 그 값으로 늘어납니다."
  },
  {
    "id": "poppet",
    "name_ko": "퍼펫",
    "name_en": "poppet",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 퍼펫 혈통입니다."
  },
  {
    "id": "portable",
    "name_ko": "휴대용",
    "name_en": "portable",
    "type": "mechanic",
    "desc": "공성 망치 같은 휴대용 공성 무기는 더 쉽게 옮길 수 있으며, 전쟁뿐 아니라 작은 분쟁이나 탐험에서도 쓰입니다."
  },
  {
    "id": "possession",
    "name_ko": "빙의",
    "name_en": "possession",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 크리처가 정신과 영혼을 대상에게 투사하게 합니다. 정신 효과에 면역인 크리처는 빙의 효과를 쓸 수 없습니다. 대상에 빙의한 동안 빙의자의 실제 몸은 무의식 상태가 되며(평소처럼 깨어날 수 없습니다), 빙의 효과로 대상에게 육체째 들어간 경우는 예외입니다. 대상이 피해를 받을 때마다 빙의자는 그 절반을 정신 피해로 받습니다. 빙의자는 자기 육체에 영향을 주는 활성 주문이나 능력의 혜택을 잃지만, 대상의 몸에 영향을 주는 대상의 활성 주문과 능력의 혜택을 얻습니다. 빙의자는 대상의 순수하게 신체적인 능력을 쓸 수 있으며, 자기 능력은 주문과 순수하게 정신적인 능력 말고는 쓸 수 없습니다. 능력이 순수하게 신체적인지 정신적인지는 GM이 정합니다. 빙의자는 대상의 명중 수정치, AC, 인내 내성, 반사 내성, 지각, 신체 기술을 쓰고, 자신의 의지 내성, 정신 기술, 주문 명중 굴림, 주문 DC를 씁니다. 투자 아이템의 혜택은 해당하는 곳에 적용됩니다(자기 수치를 쓸 때는 빙의자의 투자 아이템, 대상의 수치를 쓸 때는 대상의 투자 아이템). 빙의자는 자기 몸에 있지 않으므로 보통 시전자에게만 영향을 주는 주문을 시전해도 혜택을 받지 못합니다. 빙의자는 자기 행동을 써서 빙의한 크리처를 움직여야 합니다. 실제 몸이 받은 피해와 빙의로 받은 정신 피해를 합쳐 빙의자의 HP가 0이 되면 평소처럼 쓰러지고 빙의는 즉시 끝납니다. 대상의 HP가 먼저 0이 되면, 빙의자는 그 몸과 함께 무의식 상태가 되어 빙의를 이어 가거나, 자유 행동으로 효과를 끝내고 자기 몸으로 돌아갈 수 있습니다. 대상이 죽으면 빙의는 즉시 끝나고 빙의자는 1분 동안 기절 상태가 됩니다."
  },
  {
    "id": "potion",
    "name_ko": "물약",
    "name_en": "potion",
    "type": "mechanic",
    "desc": "물약은 마시면 활성화되는 마법 액체입니다."
  },
  {
    "id": "precious",
    "name_ko": "귀금속",
    "name_en": "precious",
    "type": "mechanic",
    "desc": "특별한 성질을 지닌 값진 재료에는 귀중한 특성이 있습니다. 아이템을 제작할 때 기본 재료 대신 쓸 수 있습니다."
  },
  {
    "id": "press",
    "name_ko": "압박",
    "name_en": "press",
    "type": "mechanic",
    "desc": "이 특성이 있는 행동으로 앞선 공격에 이어 공격할 수 있습니다. 압박 특성이 있는 행동은 현재 다중 공격 페널티를 받고 있을 때만 쓸 수 있습니다. 대비 활동을 쓰더라도 자기 턴이 아닐 때는 압박 행동을 쓸 수 없습니다. 어떤 압박 행동은 실패했을 때의 효과도 줍니다. 실패 시 더해지는 효과는 대실패에는 적용되지 않습니다. 압박 행동이 성공하면 대신 실패 효과를 적용하기로 고를 수 있습니다(예를 들어 저항 때문에 공격이 피해를 주지 못할 때 이렇게 할 수 있습니다)."
  },
  {
    "id": "processed",
    "name_ko": "가공된",
    "name_en": "processed",
    "type": "mechanic",
    "desc": "가공된 특성이 있는 연금술 소모품은 즉석 연금술로 만들 수 있지만, 너무 복잡해서 행동 하나로는 만들 수 없습니다."
  },
  {
    "id": "propulsive",
    "name_ko": "추진력",
    "name_en": "propulsive",
    "type": "mechanic",
    "desc": "추진력 원거리 무기의 피해 굴림에 근력 수정치의 절반(양수일 때)을 더합니다. 근력 수정치가 음수면 대신 근력 수정치 전부를 더합니다."
  },
  {
    "id": "protean",
    "name_ko": "프로테안",
    "name_en": "protean",
    "type": "mechanic",
    "desc": "마엘스트롬에서 생겨난 주시자 계열로, 무질서의 수호자입니다. 대개 암시야, 일정한 형태가 없는 몸, 마법 왜곡파를 일으키는 능력을 지닙니다."
  },
  {
    "id": "psyche",
    "name_ko": "사이키",
    "name_en": "psyche",
    "type": "mechanic",
    "desc": "사이키 특성이 있는 능력을 쓰려면 사이키를 해방한 상태여야 하며, 해방된 사이키가 가라앉으면 그 능력은 자동으로 끝납니다."
  },
  {
    "id": "psychic",
    "name_ko": "사이킥",
    "name_en": "psychic",
    "type": "mechanic",
    "desc": "사이킥 클래스의 능력을 나타냅니다."
  },
  {
    "id": "psychopomp",
    "name_ko": "사이코폼프",
    "name_en": "psychopomp",
    "type": "mechanic",
    "desc": "영혼을 외부 차원으로 인도하려고 뼈의 들판에서 생겨난 주시자 계열입니다. 대개 암시야, 생명 감지, 목자의 손길을 지니며 죽음 효과에 면역입니다."
  },
  {
    "id": "qlippoth",
    "name_ko": "클리포스",
    "name_en": "qlippoth",
    "type": "mechanic",
    "desc": "외부 균열에서 온 악마 계열로, 대부분의 클리포스는 불경합니다. 이들의 모습은 이들을 본 클리포스가 아닌 존재의 정신에 영향을 줍니다."
  },
  {
    "id": "radiation",
    "name_ko": "방사능",
    "name_en": "radiation",
    "type": "mechanic",
    "desc": "대개 방사성 광물에서 나오는 위험하고 대개 유독한 방출물입니다."
  },
  {
    "id": "rage",
    "name_ko": "분노",
    "name_en": "rage",
    "type": "mechanic",
    "desc": "분노 특성이 있는 능력을 쓰려면 분노한 상태여야 하며, 분노가 끝나면 그 능력도 자동으로 끝납니다."
  },
  {
    "id": "rakshasa",
    "name_ko": "락샤사",
    "name_en": "rakshasa",
    "type": "mechanic",
    "desc": "락샤사는 불경함을 체현한 신성한 영혼입니다. 대개 형태 변신을 할 수 있고 신성한 것에 약점이 있습니다."
  },
  {
    "id": "range",
    "name_ko": "사거리",
    "name_en": "range",
    "type": "mechanic",
    "desc": "이런 공격에는 고정된 사거리나 사거리 증분이 적혀 있으며, 사거리 증분은 일반 규칙을 따릅니다."
  },
  {
    "id": "ranged-trip",
    "name_ko": "원거리 넘어뜨리기",
    "name_en": "ranged-trip",
    "type": "mechanic",
    "desc": "이 무기로 첫 번째 사거리 증분까지 떨어진 거리에서 운동 기술로 넘어뜨리기를 할 수 있습니다. 이 기술 판정에는 –2 상황 페널티가 붙습니다. 무기의 명중 굴림 아이템 보너스를 판정에 보너스로 더할 수 있습니다. 근접 무기로 넘어뜨릴 때처럼, 원거리 넘어뜨리기는 넘어뜨리기에 쓸 때 피해를 주지 않습니다."
  },
  {
    "id": "rare",
    "name_ko": "희귀",
    "name_en": "rare",
    "type": "mechanic",
    "desc": "이 희귀도는 그 규칙 요소를 게임 세계에서 찾기가 매우 어렵다는 뜻입니다. 희귀한 재주, 주문, 아이템 등은 GM이 게임에 넣기로 했을 때만, 대개 플레이 중에 발견해서 쓸 수 있습니다. 이 특성이 있는 크리처는 희귀합니다. 보통 소환할 수 없습니다. 이 크리처에 관한 지식 회상 판정의 DC는 5 올라갑니다."
  },
  {
    "id": "ratfolk",
    "name_ko": "랫포크",
    "name_en": "ratfolk",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 랫포크 혈통입니다. 랫포크는 쥐를 닮은 인간형입니다."
  },
  {
    "id": "razing",
    "name_ko": "파괴",
    "name_en": "razing",
    "type": "mechanic",
    "desc": "파괴 무기는 물체, 건물, 탈것에 피해를 주는 데 특히 뛰어납니다. 파괴 무기로 물체(방패와 움직이는 물체 포함), 건물, 탈것에 피해를 줄 때마다 무기 피해 주사위 수의 두 배만큼 피해를 추가로 줍니다."
  },
  {
    "id": "reach",
    "name_ko": "도달",
    "name_en": "reach",
    "type": "mechanic",
    "desc": "이 특성이 있는 자연 공격은 인접한 크리처뿐 아니라 적힌 거리까지 떨어진 크리처를 공격할 수 있습니다. 이 특성이 있는 무기는 길어서 인접한 크리처뿐 아니라 10피트까지 떨어진 크리처를 공격할 수 있습니다. 무기를 든 팔다리에 이미 도달 거리가 있는 크리처라면 무기가 도달 거리를 5피트 늘립니다."
  },
  {
    "id": "reckless",
    "name_ko": "무모한",
    "name_en": "reckless",
    "type": "mechanic",
    "desc": "무모한 특성이 있는 행동은 조종사가 탈것의 통제를 잃을 위험이 있습니다. 무모한 행동을 하려면 조종사는 먼저 탈것의 통제를 유지하는 알맞은 조종 판정을 시도해야 합니다."
  },
  {
    "id": "recovery",
    "name_ko": "복원",
    "name_en": "recovery",
    "type": "mechanic",
    "desc": "복원 무기는 목표를 빗나가면 던진 사람에게 돌아오도록 만든 투척 무기입니다. 이 무기로 던지는 타격에 실패하면 타격이 끝난 뒤 무기가 손으로 날아와 다시 시도할 수 있습니다. 무기가 돌아올 때 손이 가득 차 있으면 당신의 공간 바닥에 떨어집니다."
  },
  {
    "id": "reflection",
    "name_ko": "반영",
    "name_en": "reflection",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 리플렉션 다재다능한 유산을 지닙니다. 리플렉션은 복제, 차원 복사 같은 방식으로 살아 있는 사람을 본뜬 존재입니다. 이 특성이 있는 능력은 리플렉션만 쓰거나 고를 수 있습니다."
  },
  {
    "id": "reincarnated",
    "name_ko": "환생",
    "name_en": "reincarnated",
    "type": "mechanic",
    "desc": "이 혈통 재주는 배경 설정에서든 플레이 중에 일어난 환생으로든 적어도 한 번 환생한 캐릭터라면 누구나 고를 수 있습니다."
  },
  {
    "id": "relic",
    "name_ko": "유물",
    "name_en": "relic",
    "type": "mechanic",
    "desc": "유물 특성이 있는 아이템은 사용자와 함께 힘이 커집니다."
  },
  {
    "id": "reload",
    "name_ko": "재장전",
    "name_en": "reload",
    "type": "mechanic",
    "desc": "모든 무기는 자세를 잡는 데 시간이 들지만, 많은 원거리 무기는 장전과 재장전도 필요합니다. 이 항목은 재장전에 상호작용 행동이 몇 번 드는지 나타냅니다. 탄약을 꺼내고 쏘는 것이 한 행동에 들어 있으면 0일 수 있습니다. 재장전에 2행동 이상이 들면, 한 활동으로 이어서 해야 하는지, 일부는 이번 턴에 나머지는 다음 턴에 해도 되는지 GM이 정합니다."
  },
  {
    "id": "repeating",
    "name_ko": "연발",
    "name_en": "repeating",
    "type": "mechanic",
    "desc": "이 무기는 다른 석궁이나 총기처럼 볼트나 탄환을 한 발씩 장전할 수 없고, 특수 탄약이 든 탄창을 전용 슬롯에 끼워야 합니다. 탄창을 끼우면 쏘려고 장전 동작을 할 때마다 탄약이 자동으로 들어가, 재장전이 재장전 항목의 값(대개 0)으로 줄어듭니다. 탄약이 다 떨어지면 새 탄창을 끼워야 하며, 빈손과 상호작용 행동 3번(옛 탄창 빼기, 새 탄창 꺼내기, 새 탄창 끼우기)이 필요합니다. 이 행동들은 연달아 하지 않아도 됩니다."
  },
  {
    "id": "resonant",
    "name_ko": "공명",
    "name_en": "resonant",
    "type": "mechanic",
    "desc": "이 무기는 에너지 피해를 흘려보낼 수 있습니다. 공명 무기를 들고 있는 동안 에너지 전도 자유 행동을 얻습니다."
  },
  {
    "id": "revelation",
    "name_ko": "계시",
    "name_en": "revelation",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 사물을 있는 그대로 봅니다."
  },
  {
    "id": "saggorak",
    "name_ko": "사그고락",
    "name_en": "saggorak",
    "type": "mechanic",
    "desc": "사그고락의 고대 드워프 대장장이들은 놀랍도록 강력한 룬을 여럿 고안했습니다. 제작에 전설 숙련이 있거나 코블라르 시의 노련한 드워프 장인만이 사그고락 특성이 있는 룬을 새기고 옮기고 지울 수 있습니다. 위력이 막대하므로 모든 사그고락 룬은 속성 룬 슬롯을 둘 차지하며, 따라서 +2 이상의 위력 룬이 있는 갑옷과 무기에만 새길 수 있습니다."
  },
  {
    "id": "sahkil",
    "name_ko": "사킬",
    "name_en": "sahkil",
    "type": "mechanic",
    "desc": "사킬은 필멸 크리처 사이에 공포와 불안을 퍼뜨리며 즐거워하는 악마입니다. 대개 암시야를 지니고 공포에 면역이며 선에 약점이 있습니다."
  },
  {
    "id": "samsaran",
    "name_ko": "삼사란",
    "name_en": "samsaran",
    "type": "mechanic",
    "desc": "지하 태생의 푸른 피부를 지닌 종족으로, 죽으면 환생하며 전생의 조각을 기억합니다."
  },
  {
    "id": "sanctified",
    "name_ko": "성별화",
    "name_en": "sanctified",
    "type": "mechanic",
    "desc": "당신이 신성하거나 불경하다면, 성별화 행동과 주문은 같은 특성을 얻습니다."
  },
  {
    "id": "scatter",
    "name_ko": "산탄",
    "name_en": "scatter",
    "type": "mechanic",
    "desc": "이 무기는 작은 탄환 여러 개를 넓게 흩뿌립니다. 산탄에는 언제나 흩뿌림 반경을 나타내는 범위가 붙습니다. 명중하면 산탄 무기 공격의 주 대상은 적힌 피해를 받고, 대상과 그 주위 적힌 반경 안의 다른 모든 크리처는 무기 피해 주사위마다 튐 피해 1을 받습니다."
  },
  {
    "id": "scroll",
    "name_ko": "두루마리",
    "name_en": "scroll",
    "type": "mechanic",
    "desc": "두루마리에는 주문 슬롯 없이 시전할 수 있는 주문 하나가 담겨 있습니다."
  },
  {
    "id": "scrying",
    "name_ko": "염탐",
    "name_en": "scrying",
    "type": "mechanic",
    "desc": "점술 효과는 자기 눈과 귀 대신 감지기나 장치를 통해 멀리서 보거나 듣거나 다른 감각 정보를 얻게 해 줍니다."
  },
  {
    "id": "sea-devil",
    "name_ko": "씨 데빌",
    "name_en": "sea-devil",
    "type": "mechanic",
    "desc": "바다에 사는 사악한 인간형으로, 씨 데빌은 대개 암시야와 파동 감지를 지닙니다."
  },
  {
    "id": "sedacthy",
    "name_ko": "세다시",
    "name_en": "sedacthy",
    "type": "mechanic",
    "desc": "바다 생물과 소통하는 바다 거주 인간형으로, 대개 암시야와 파동 감지를 지닙니다."
  },
  {
    "id": "serpentfolk",
    "name_ko": "서펜트포크",
    "name_en": "serpentfolk",
    "type": "mechanic",
    "desc": "서펜트포크는 뱀을 닮은 인간형 계열입니다."
  },
  {
    "id": "shabti",
    "name_ko": "샤브티",
    "name_en": "shabti",
    "type": "mechanic",
    "desc": "샤브티는 원래 살아 있는 크리처의 죄를 사후에 대신 심판받으려고 만든 인간형 구조물입니다."
  },
  {
    "id": "shade",
    "name_ko": "그늘족",
    "name_en": "shade",
    "type": "mechanic",
    "desc": "그늘은 심판받은 뒤 다른 차원 태생의 크리처로 변한 필멸자의 영혼입니다. 청원자는 고향 차원의 기본 환경 효과를 견딜 수 있습니다."
  },
  {
    "id": "shadow",
    "name_ko": "그림자",
    "name_en": "shadow",
    "type": "mechanic",
    "desc": "이 마법은 그림자나 저승의 에너지를 다룹니다."
  },
  {
    "id": "shisk",
    "name_ko": "시스크",
    "name_en": "shisk",
    "type": "mechanic",
    "desc": "뼈 깃털로 덮인 비밀스러운 인간형으로, 지하에 삽니다."
  },
  {
    "id": "shoony",
    "name_ko": "슈니",
    "name_en": "shoony",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 슈니 혈통입니다."
  },
  {
    "id": "shove",
    "name_ko": "밀기",
    "name_en": "shove",
    "type": "mechanic",
    "desc": "빈손이 없어도 이 무기로 운동 기술을 써서 밀기를 할 수 있습니다. 이때 무기의 도달 거리를 쓰고(당신의 것과 다르다면), 무기의 명중 굴림 아이템 보너스를 운동 판정에 아이템 보너스로 더합니다. 이 무기로 미는 판정에 대실패하면, 무기를 떨어뜨리고 대실패 대신 실패의 효과를 받을 수 있습니다."
  },
  {
    "id": "skeleton",
    "name_ko": "스켈레톤",
    "name_en": "skeleton",
    "type": "mechanic",
    "desc": "죽은 크리처의 해골을 공허 에너지로 움직이게 해서 만든 언데드입니다. 이 특성이 있는 능력은 스켈레톤만 쓰거나 고를 수 있습니다."
  },
  {
    "id": "skelm",
    "name_ko": "스켈름",
    "name_en": "skelm",
    "type": "mechanic",
    "desc": "분노와 앙심으로 남을 지배하려 드는, 괴물 같고 화가 가득한 인간 혐오자입니다."
  },
  {
    "id": "skill",
    "name_ko": "기술",
    "name_en": "skill",
    "type": "mechanic",
    "desc": "기술 특성이 있는 일반 재주는 기술과 그 행동을 향상시키거나 기술의 새 행동을 줍니다. 이 특성이 있는 재주는 클래스가 기술 재주나 일반 재주를 줄 때 고를 수 있습니다. 기술 특성이 있는 아키타입 재주는 그 아키타입의 헌신 재주가 있으면 기술 재주 대신 고를 수 있습니다."
  },
  {
    "id": "skulk",
    "name_ko": "스컬크",
    "name_en": "skulk",
    "type": "mechanic",
    "desc": "스컬크는 피부색을 바꿔 몸을 숨길 수 있는 인간형 계열입니다."
  },
  {
    "id": "sleep",
    "name_ko": "수면",
    "name_en": "sleep",
    "type": "mechanic",
    "desc": "이 효과는 크리처를 잠들게 하거나 졸리게 할 수 있습니다."
  },
  {
    "id": "snare",
    "name_ko": "올가미",
    "name_en": "snare",
    "type": "mechanic",
    "desc": "주로 레인저가 만드는 덫으로, 올가미는 빠르게 만들어 전장에서 쓸 수 있도록 특별한 규칙을 따릅니다."
  },
  {
    "id": "social",
    "name_ko": "사회적",
    "name_en": "social",
    "type": "mechanic",
    "desc": "사회적 특성이 있는 행동과 능력은 비질란테가 사회적 신분일 때만 쓸 수 있습니다."
  },
  {
    "id": "sorcerer",
    "name_ko": "소서러",
    "name_en": "sorcerer",
    "type": "mechanic",
    "desc": "소서러 클래스의 능력을 나타냅니다."
  },
  {
    "id": "soulbound",
    "name_ko": "소울바운드",
    "name_en": "soulbound",
    "type": "mechanic",
    "desc": "한때 살아 있던 크리처의 영혼 조각으로 정신을 강화한 구조물입니다."
  },
  {
    "id": "spellgun",
    "name_ko": "주문 총",
    "name_en": "spellgun",
    "type": "mechanic",
    "desc": "주문 총 특성은 탄환처럼 날아가는 마법 효과를 만들어 내는 아이템에 붙습니다. 주문 총으로는 주문 명중 굴림을 하거나, 단순 총기 숙련도로 원거리 명중 굴림을 할 수 있습니다. 주문 총에는 사거리 증분이 있으며, 어느 명중 굴림을 하든 적용됩니다. 단순 총기 수정치를 쓸 수는 있지만 주문 총은 실제 총기가 아닙니다. 총기 타격의 피해나 치명타 특화 같은 다른 혜택은 받지 못합니다. 마찬가지로 주문 총은 장전하거나 재장전할 수 없고, 부적을 붙일 수 없으며, 총기 타격을 하게 해 주는 행동의 일부로 주문 총 타격을 할 수도 없습니다."
  },
  {
    "id": "spellheart",
    "name_ko": "주문심장",
    "name_en": "spellheart",
    "type": "mechanic",
    "desc": "주문심장은 부적과 비슷하게 작동하는 영구 아이템입니다. 주문심장은 주문심장 붙이기 활동으로 붙이며, 이 활동은 부적 붙이기와 같습니다. 아이템 하나에 부적 하나라는 제한은 그대로라, 아이템에는 주문심장과 부적 중 하나만 붙일 수 있습니다. 주문심장으로 캔트립을 시전할 때 당신의 주문 명중 굴림이나 주문 DC가 더 높으면 그것을 쓸 수 있습니다. 주문심장을 제작하려면 주문심장이 시전할 수 있는 주문이 필요합니다. 예를 들어 최상급 다섯 깃털 화환에는 공중 보행, 돌풍 폭발, 바람의 벽이 필요합니다."
  },
  {
    "id": "spellshape",
    "name_ko": "주문변형",
    "name_en": "spellshape",
    "type": "mechanic",
    "desc": "주문변형 행동은 주문의 성질을 손봅니다. 주문변형 행동은 바꾸려는 주문을 시전하기 바로 앞에 써야 합니다. 바로 다음에 주문 시전이 아닌 다른 행동(자유 행동과 반응 포함)을 하면 주문변형 행동의 혜택은 사라집니다. 주문을 시전하기 전에 턴이 끝나도 혜택은 사라집니다. 주문변형 행동이 더하는 추가 효과는 주문변형 행동 자체가 아니라 주문 효과의 일부입니다."
  },
  {
    "id": "spirit",
    "name_ko": "영혼",
    "name_en": "spirit",
    "type": "mechanic",
    "desc": "이 특성이 있는 효과는 영적 본질을 지닌 크리처에게 영향을 줄 수 있으며 영혼 피해를 줄 수도 있습니다. 이 특성이 있는 크리처는 영적 본질로 규정됩니다. 영혼 크리처에게는 물질적 형태가 없는 경우가 많습니다."
  },
  {
    "id": "splash",
    "name_ko": "방사",
    "name_en": "splash",
    "type": "mechanic",
    "desc": "연금술 폭탄 같은 일부 무기와 효과에는 방사 특성이 있습니다. 방사 특성이 있는 투척 무기의 피해 굴림에는 근력 수정치를 더하지 않습니다(아이템에 폭탄 특성이 없어도 마찬가지입니다). 방사 무기나 효과는 실패, 성공, 대성공 때 대상에게 적힌 방사 피해를 주고, 성공이나 대성공 때는 대상의 5피트 안에 있는 다른 모든 크리처에게도 줍니다. 대실패하면 완전히 빗나가 피해를 주지 않습니다. 대상의 저항이나 약점을 적용하기 전에 방사 피해를 대상에게 준 처음 피해와 합칩니다. 치명타가 나도 방사 피해는 배가되지 않습니다."
  },
  {
    "id": "splash-10",
    "name_ko": "방사 10 피트",
    "name_en": "splash-10",
    "type": "mechanic",
    "desc": "연금술 폭탄 같은 일부 무기와 효과에는 방사 특성이 있습니다. 방사 특성이 있는 투척 무기의 피해 굴림에는 근력 수정치를 더하지 않습니다(아이템에 폭탄 특성이 없어도 마찬가지입니다). 방사 무기나 효과는 실패, 성공, 대성공 때 대상에게 적힌 방사 피해를 주고, 성공이나 대성공 때는 대상의 5피트 안에 있는 다른 모든 크리처에게도 줍니다. 대실패하면 완전히 빗나가 피해를 주지 않습니다. 대상의 저항이나 약점을 적용하기 전에 방사 피해를 대상에게 준 처음 피해와 합칩니다. 치명타가 나도 방사 피해는 배가되지 않습니다."
  },
  {
    "id": "spriggan",
    "name_ko": "스프리건",
    "name_en": "spriggan",
    "type": "mechanic",
    "desc": "노움의 친족으로, 스프리건은 대개 사악하며 몸집을 키워 거인처럼 될 수 있습니다."
  },
  {
    "id": "sprite",
    "name_ko": "스프라이트",
    "name_en": "sprite",
    "type": "mechanic",
    "desc": "원시 마법과 깊이 이어진, 날개 달린 아주 작은 페이 계열입니다."
  },
  {
    "id": "staff",
    "name_ko": "지팡이",
    "name_en": "staff",
    "type": "mechanic",
    "desc": "이 마법 아이템에는 특정 주제의 주문이 담겨 있으며, 주문시전자가 지팡이를 준비하면 주문을 더 시전할 수 있습니다."
  },
  {
    "id": "steam",
    "name_ko": "증기",
    "name_en": "steam",
    "type": "mechanic",
    "desc": "이 특성이 있는 아이템은 물을 끓여 증기를 만들어 부품을 움직이는 기관으로 작동합니다."
  },
  {
    "id": "stheno",
    "name_ko": "스텐노",
    "name_en": "stheno",
    "type": "mechanic",
    "desc": "스텐노는 메두사와 친족인 인간형으로, 머리카락이 뱀입니다."
  },
  {
    "id": "strix",
    "name_ko": "스트릭스",
    "name_en": "strix",
    "type": "mechanic",
    "desc": "날개 달린 인간형으로, 대부분 첼리악스와 그 주변에 삽니다."
  },
  {
    "id": "structure",
    "name_ko": "구조물",
    "name_en": "structure",
    "type": "mechanic",
    "desc": "구조물 특성이 있는 주문, 아이템 활성화, 능력은 마법 건물이나 다른 구조물을 만듭니다. 구조물은 다른 구조물이 없는 땅 위에 만들어야 합니다. 구조물은 자연 지형에 맞춰 그곳에 지을 때 필요한 구조를 갖춥니다. 연못이나 바위 첨탑 같은 작은 지형지물에 맞춰 형태를 바꾸지만, 물이나 단단하지 않은 표면 위에는 만들 수 없습니다. 아래에 단단한 땅이 있는 눈, 모래 언덕 같은 무른 표면 위에 만들면 구조물의 토대가(있다면) 단단한 땅까지 닿습니다. 늪이나 지진이 잦은 곳처럼 단단하지만 불안정한 표면 위에 있다면 매일 DC 3 단순 판정을 굴리며, 실패하면 구조물이 가라앉거나 무너지기 시작합니다. 구조물은 나타날 때 범위 안의 크리처를 해치지 않으며, 군중 속이나 인구가 밀집한 곳에는 만들 수 없습니다. 만들어질 때 뜻하지 않게 구조물 안에 갇힌 크리처는 다치지 않은 채 완성된 구조물 안에 있게 되며, 언제나 빠져나갈 길이 있습니다. 효과가 끝날 때 구조물 안에 있던 크리처는 다치지 않으며, 위층에 있었다면 땅에 무사히 내려앉습니다."
  },
  {
    "id": "subjective-gravity",
    "name_ko": "주관적 중력",
    "name_en": "subjective-gravity",
    "type": "mechanic",
    "desc": "질량이 있는 모든 물체는 같은 힘의 중력 중심이 될 수 있지만, 무지성이 아닌 크리처가 그렇게 하려고 할 때만입니다. 주인 없는 아이템, 물체, 무지성 크리처에게 이 차원은 미세 중력입니다. 주관적 중력이 있는 차원의 크리처는 발 쪽을 ‘아래’라고 상상하면 단단한 표면을 따라 평소처럼 움직일 수 있습니다. 이 아래 방향을 정하는 것은 집중 특성이 있는 자유 행동입니다. 공중에 떠 있는 크리처는 ‘아래’ 방향을 골라 그쪽으로 떨어지면서 속도나 비행 이동 속도까지 움직여 비행을 흉내 낼 수 있습니다. 이 유사 비행에는 비행 행동을 씁니다."
  },
  {
    "id": "subtle",
    "name_ko": "은밀",
    "name_en": "subtle",
    "type": "mechanic",
    "desc": "미묘한 특성이 있는 주문은 주문을 외우지 않고 시전할 수 있으며 눈에 띄는 징후가 없습니다."
  },
  {
    "id": "suli",
    "name_ko": "술리",
    "name_en": "suli",
    "type": "mechanic",
    "desc": "술리는 잔에게서 내려온 차원 혈손입니다."
  },
  {
    "id": "summoned",
    "name_ko": "소환됨",
    "name_en": "summoned",
    "type": "mechanic",
    "desc": "주문이나 효과로 불러낸 크리처는 소환 특성을 얻습니다. 소환된 크리처는 다른 크리처를 소환하거나, 값어치 있는 것을 만들거나, 비용이 드는 주문을 시전할 수 없습니다. 하수인 특성이 있습니다. 자신을 소환한 주문과 같거나 높은 랭크의 주문을 시전하려 하면 소환 마법을 압도하여, 그 주문은 실패하고 소환 주문은 끝납니다. 그 밖에는 소환된 크리처가 같은 종류의 크리처의 기본 능력을 씁니다. 대개 최선을 다해 당신의 적을 공격합니다. 소통할 수 있다면 명령을 시도할 수 있지만, 명령을 얼마나 따를지는 GM이 정합니다. 주문 시전을 마치는 즉시 소환된 크리처는 그 턴에 2행동을 씁니다. 소환된 크리처에게서 생겨난 산물이나 다른 크리처는 소환된 크리처가 사라지면 원래 상태(산물이라면 대개 시체)로 돌아갑니다. 그 상태가 무엇인지 분명하지 않으면 GM이 정합니다. 소환된 크리처는 여러 주문과 효과로 추방할 수 있습니다. HP가 0이 되거나 자신을 부른 주문이 끝나면 자동으로 추방됩니다."
  },
  {
    "id": "summoner",
    "name_ko": "소환사",
    "name_en": "summoner",
    "type": "mechanic",
    "desc": "소환사 클래스의 능력을 나타냅니다."
  },
  {
    "id": "surki",
    "name_ko": "수르키",
    "name_en": "surki",
    "type": "mechanic",
    "desc": "수르키는 지하에 사는 곤충형 혈통으로, 주위의 마법을 흡수해 독특한 적응 형질로 진화합니다."
  },
  {
    "id": "swarm",
    "name_ko": "떼",
    "name_en": "swarm",
    "type": "mechanic",
    "desc": "떼는 한 몬스터로 작동하는 크리처의 무리나 구름입니다. 크기 항목은 무리 전체의 크기를 나타내지만, 대부분의 떼에서 무리를 이루는 개체는 초소형입니다. 떼는 다른 크리처와 같은 공간을 차지할 수 있으며, 피해를 주는 행동을 쓰려면 그래야 합니다. 떼는 대개 범위에 피해를 주는 효과(범위 주문, 방사 무기 등)에 약점이 있습니다. 떼는 붙잡힘, 넘어짐, 포박 상태에 면역입니다."
  },
  {
    "id": "swashbuckler",
    "name_ko": "스워시버클러",
    "name_en": "swashbuckler",
    "type": "mechanic",
    "desc": "스워시버클러 클래스의 능력을 나타냅니다."
  },
  {
    "id": "sweep",
    "name_ko": "휩쓸기",
    "name_en": "sweep",
    "type": "mechanic",
    "desc": "이 무기는 넓게 휩쓸거나 회전하며 공격해 여러 적을 공격하기가 쉽습니다. 이 무기로 공격할 때, 이번 턴에 이미 이 무기로 다른 대상을 공격하려 했다면 명중 굴림에 +1 상황 보너스를 받습니다."
  },
  {
    "id": "sylph",
    "name_ko": "실프",
    "name_en": "sylph",
    "type": "mechanic",
    "desc": "공기의 차원 존재에게서 내려온 지니킨의 한 갈래입니다."
  },
  {
    "id": "talisman",
    "name_ko": "탈리스만",
    "name_en": "talisman",
    "type": "mechanic",
    "desc": "부적은 갑옷, 방패, 무기(붙인 아이템이라 부릅니다)에 붙이는 작은 물건입니다. 아이템에 붙은 부적을 활성화하려면 그 아이템을 들거나 착용하고 있어야 합니다. 부적은 한 번 활성화하면 영구히 타 버립니다."
  },
  {
    "id": "talos",
    "name_ko": "탈로스",
    "name_en": "talos",
    "type": "mechanic",
    "desc": "탈로스는 주라에게서 내려온 차원 혈손입니다."
  },
  {
    "id": "tandem",
    "name_ko": "협동",
    "name_en": "tandem",
    "type": "mechanic",
    "desc": "이 특성이 있는 행동은 당신과 에이돌론이 함께 움직이는 것입니다. 당신이나 에이돌론 중 하나라도 행동할 수 없거나, 에이돌론을 현현하지 않았거나, 에이돌론 융합 재주처럼 에이돌론이 별개의 존재가 아닌 방식으로 현현했다면 협동 행동을 쓸 수 없습니다. 협동 행동은 당신과 에이돌론이 각자 행동하게 해 주는 경우가 많지만, 그 행동은 당신과 에이돌론이 따로 하는 행동이어야 합니다. 협동 행동으로 다른 협동 행동을 할 수는 없습니다."
  },
  {
    "id": "tane",
    "name_ko": "테인",
    "name_en": "tane",
    "type": "mechanic",
    "desc": "테인은 아득한 옛날 첫 세계의 고대자들이 만든 강력한 크리처입니다. 모든 테인은 자신이 있는 차원을 고향 차원으로 취급합니다."
  },
  {
    "id": "tanggal",
    "name_ko": "탕갈",
    "name_en": "tanggal",
    "type": "mechanic",
    "desc": "사람을 잡아먹는 기형체 계열로, 사냥할 때 몸을 두 조각으로 나눌 수 있는 여러 인간형 크리처로 이루어져 있습니다."
  },
  {
    "id": "tattoo",
    "name_ko": "문신",
    "name_en": "tattoo",
    "type": "mechanic",
    "desc": "문신은 크리처의 피부에 그리거나 새기는 아이템으로, 대개 그림이나 상징의 형태입니다."
  },
  {
    "id": "tea",
    "name_ko": "차",
    "name_en": "tea",
    "type": "mechanic",
    "desc": "마법 차는 물약의 한 종류입니다. 마시면 활성화되며 다 쓰입니다. 마법 차에는 물약 특성과 차 특성이 있습니다. 마법 차 한 회분을 제작할 때 제공하는 원재료는 진귀하고 값비싼 찻잎입니다. 마법 차를 만드는 과정에는 찻잎에 마법 시약을 주입하고, 물을 정화하고, 찻잎을 물에 우리는 일이 포함되며, 그 결과 유난히 맛있는 물약이 됩니다. 마법 차는 물약처럼 상호작용 행동으로 직접 마시거나 다른 크리처에게 먹여 활성화할 수 있습니다. 또한 고급 다기(이 장인 도구는 이 활동을 동시에 하는 네 명까지 함께 쓸 수 있습니다)를 써서 10분 활동으로 차를 우려 짧은 다도 중에 마시거나 누군가에게 대접해 활성화할 수도 있으며, 그 뒤 마법 차의 효과가 시작됩니다. 이렇게 활성화하면 각 항목의 다도에 적힌 대로 효과가 강해집니다. 마법 차 한 회분을 마시면 24시간 동안 그 종류의 마법 차에 일시적으로 면역이 됩니다."
  },
  {
    "id": "tearing",
    "name_ko": "찢기",
    "name_en": "tearing",
    "type": "mechanic",
    "desc": "이 무기의 날에는 휘어진 이빨이 있어 피 흘리는 상처를 남깁니다. 이 무기로 크리처를 맞히면 지속 출혈 피해 1을 추가로 줍니다. 무기에 상급 강타 룬이 있으면 지속 출혈 피해 2로 늘어납니다."
  },
  {
    "id": "tech",
    "name_ko": "테크",
    "name_en": "tech",
    "type": "mechanic",
    "desc": "기술 특성이 있는 장비는 전기에 의존하며 오작동 상태가 될 수 있습니다. 인공 지능, 로봇, 포탑처럼 기술 특성이 있는 크리처와 위험 요소도 있습니다. 기술 특성이 있는 갑옷에는 전자 장치, 컴퓨터 시스템, 내장 동력원, 통신 장치가 들어 있습니다. 기술 특성이 있는 방패에는 전자 장치, 컴퓨터 시스템, 내장 동력원이 들어 있습니다. 기술 특성이 있는 무기에는 전자 장치, 컴퓨터 시스템, 동력원이 들어 있습니다. 대개 내장 동력원에 의존하지만(동력 특성이 없는 근접 무기 등), 공격할 때마다 배터리를 소모하는 무기도 있습니다. 사이버네틱 증강은 마법이 아니라 기술이지만, 사이버네틱에 영향을 준다고 명시하지 않는 한 기술을 대상으로 하는 효과나 공격의 영향을 받지 않습니다."
  },
  {
    "id": "telepathy",
    "name_ko": "정신감응",
    "name_en": "telepathy",
    "type": "mechanic",
    "desc": "정신감응이 있는 크리처는 다른 크리처와 정신으로 소통할 수 있습니다. 상대의 생각에 특별히 접근할 수는 없으며, 평범한 말보다 많은 정보를 전하지도 않습니다."
  },
  {
    "id": "teleportation",
    "name_ko": "순간이동",
    "name_en": "teleportation",
    "type": "mechanic",
    "desc": "순간이동 효과는 공간의 한 지점에서 다른 지점으로 즉시 움직이게 해 줍니다. 순간이동은 보통 이동에 반응하는 반응을 유발하지 않습니다."
  },
  {
    "id": "tengu",
    "name_ko": "텐구",
    "name_en": "tengu",
    "type": "mechanic",
    "desc": "이 특성이 있는 크리처는 텐구 혈통입니다. 텐구는 까마귀를 닮은 인간형입니다. 이 특성이 있는 능력은 텐구만 쓰거나 고를 수 있습니다. 이 특성이 있는 아이템은 텐구가 만들고 씁니다."
  },
  {
    "id": "tethered",
    "name_ko": "밧줄",
    "name_en": "tethered",
    "type": "mechanic",
    "desc": "이 무기는 밧줄이나 사슬에 묶여 있어 손을 떠난 뒤에도 회수할 수 있습니다. 빈손이 있으면(양손 밧줄 무기를 방금 던져 무기의 밧줄만 쥐고 있는 경우 포함), 원거리 공격으로 던졌거나 무장 해제당한 뒤에 상호작용 행동으로 무기를 다시 손에 당겨 올 수 있습니다(다른 크리처가 쥐고 있지 않다면)."
  },
  {
    "id": "thaumaturge",
    "name_ko": "쏘마터지",
    "name_en": "thaumaturge",
    "type": "mechanic",
    "desc": "타우마투르그 클래스의 능력을 나타냅니다."
  },
  {
    "id": "thrown",
    "name_ko": "투척",
    "name_en": "thrown",
    "type": "mechanic",
    "desc": "이 무기를 원거리 공격으로 던질 수 있습니다. 투척 무기는 근접 무기처럼 피해에 근력 수정치를 더합니다. 근접 무기에 이 특성이 있으면 사거리 증분도 함께 적힙니다."
  },
  {
    "id": "time",
    "name_ko": "시간",
    "name_en": "time",
    "type": "mechanic",
    "desc": "시간 크리처는 시간의 차원 태생입니다. 늙지 않으며, 초자연적 굶주림에 이끌리는 것도 있지만 살아가는 데 먹거나 마실 필요는 없습니다. 시간의 차원의 기본 환경 효과를 견딜 수 있습니다."
  },
  {
    "id": "titan",
    "name_ko": "티탄",
    "name_en": "titan",
    "type": "mechanic",
    "desc": "티탄은 필멸 종족보다 먼저 존재한, 신에 버금가는 힘을 지닌 거대한 태초의 크리처입니다."
  },
  {
    "id": "training",
    "name_ko": "훈련",
    "name_en": "training",
    "type": "mechanic",
    "desc": "훈련 무기는 동물에게 공격할 대상을 알려 주어 전투에 참여하도록 훈련할 때 쓰도록 만들어졌습니다. 훈련 무기로 크리처를 타격하면 당신의 동물 동료나 결속한 동물이 그 대상에게 하는 다음 명중 굴림에 +1 상황 보너스를 받습니다."
  },
  {
    "id": "transcendence",
    "name_ko": "초월",
    "name_en": "transcendence",
    "type": "mechanic",
    "desc": "초월은 이그젬플러의 신성한 불꽃의 힘을 이콘 하나로 흘려보내 필멸을 넘어서는 기적을 행하는 것입니다. 이콘마다 초월 특성이 있는 행동이 하나씩 있으며, 이를 쓰는 것을 초월 점화라 합니다. 이 행동을 쓰려면 신성한 불꽃이 그 이콘에 깃들어 있어야 하고, 그 이콘을 쓸 준비가 되어 있어야 합니다(대개 무기 이콘을 들거나 착용 이콘을 착용한 상태). 초월 점화 직후 신성한 불꽃은 그 이콘에서 강제로 튕겨 나가 당신이 고른 다른 이콘에 자리 잡습니다. 초월 점화는 라운드당 한 번만 할 수 있습니다. 신성한 불꽃에서 나오므로 초월 행동에는 신성 특성이 있습니다."
  },
  {
    "id": "trap",
    "name_ko": "함정",
    "name_en": "trap",
    "type": "mechanic",
    "desc": "이 특성이 있는 위험 요소나 아이템은 침입자를 막으려고 만든 것입니다."
  },
  {
    "id": "troll",
    "name_ko": "트롤",
    "name_en": "troll",
    "type": "mechanic",
    "desc": "트롤은 거대하고 난폭한 크리처로, 무생물로 변하는 것으로 잘 알려져 있습니다."
  },
  {
    "id": "troop",
    "name_ko": "부대",
    "name_en": "troop",
    "type": "mechanic",
    "desc": "부대는 대개 소형이나 중형인 구성 크리처들이 조직적으로 모여 하나처럼 움직이는 집단입니다. 공격을 충분히 받고 동료가 쓰러질수록 부대는 크기가 줄어듭니다. 부대는 대개 부대 방어와 부대 이동 능력이 있으며, 대부분 범위 피해와 방사 피해에 약점이 있습니다. 여러 개별 크리처로 이루어져 있으므로 소환할 수 없습니다."
  },
  {
    "id": "true-name",
    "name_ko": "진명",
    "name_en": "true-name",
    "type": "mechanic",
    "desc": "일부 주문, 재주, 아이템에는 진명 특성이 있습니다. 이 특성은 그것을 쓰려면 크리처의 진명을 알아야 한다는 뜻입니다."
  },
  {
    "id": "twin",
    "name_ko": "쌍수",
    "name_en": "twin",
    "type": "mechanic",
    "desc": "이 무기는 서로 보완하며 한 쌍으로 씁니다. 쌍수 무기로 공격할 때, 이번 턴에 이미 같은 종류의 다른 무기로 공격했다면 피해 굴림에 무기 피해 주사위 수만큼 상황 보너스를 더합니다. 이 특성의 혜택을 받으려면 무기의 종류가 같아야 하지만 룬까지 같을 필요는 없습니다."
  },
  {
    "id": "two-hand",
    "name_ko": "양손",
    "name_en": "two-hand",
    "type": "mechanic",
    "desc": "이 무기는 두 손으로 들 수 있습니다. 그러면 무기 피해 주사위가 적힌 값으로 바뀝니다. 이 변화는 강타 룬에서 오는 것을 포함해 무기의 모든 피해 주사위에 적용됩니다."
  },
  {
    "id": "uncommon",
    "name_ko": "고급",
    "name_en": "uncommon",
    "type": "mechanic",
    "desc": "고급 희귀도인 것은 특별한 훈련이 필요하거나 특정 문화나 세계의 특정 지역에서 나옵니다. 일부 캐릭터 선택지는 고급 선택지를 쓸 수 있게 해 주며, GM은 누구에게나 허용할 수 있습니다. 고급 크리처는 일반 크리처보다 알려진 것이 적습니다. 보통 소환할 수 없습니다. 이 크리처에 관한 지식 회상 판정의 DC는 2 올라갑니다."
  },
  {
    "id": "undead",
    "name_ko": "언데드",
    "name_en": "undead",
    "type": "mechanic",
    "desc": "한때 살아 있던 이 크리처는 죽은 뒤 공허 에너지와 영혼을 타락시키는 불경한 마법이 스며들었습니다. 언데드 크리처는 HP가 0이 되면 파괴됩니다. 언데드 크리처는 활력 에너지에 피해를 받고 공허 에너지로 치유되며, 활력 치유 효과의 혜택을 받지 못합니다."
  },
  {
    "id": "undine",
    "name_ko": "운디네",
    "name_en": "undine",
    "type": "mechanic",
    "desc": "물의 차원 존재에게서 내려온 지니킨의 한 갈래입니다."
  },
  {
    "id": "unholy",
    "name_ko": "불경한",
    "name_en": "unholy",
    "type": "mechanic",
    "desc": "불경한 특성이 있는 효과는 잔혹함과 죄악의 강력한 마법적 힘과 이어져 있습니다. 신성한 크리처에게 더 강한 효과를 내는 경우가 많습니다. 이 특성이 있는 크리처는 불경한 대의에 깊이 헌신하며, 신성한 것에 약점이 있는 경우가 많습니다. 불경한 것에 약점이 있는 크리처가 불경한 아이템이나 효과를 쓰면 그 약점으로 피해를 받습니다."
  },
  {
    "id": "unique",
    "name_ko": "고유",
    "name_en": "unique",
    "type": "mechanic",
    "desc": "이 특성이 있는 규칙 요소는 하나뿐입니다. 이 특성이 있는 크리처에 관한 지식 회상 판정의 DC는 10 올라갑니다."
  },
  {
    "id": "unstable",
    "name_ko": "불안정",
    "name_en": "unstable",
    "type": "mechanic",
    "desc": "불안정 행동은 당신조차 완전히 예측할 수 없는 혁신의 실험적 기능에 의존합니다. 혁신에 불안정 행동을 한 번 쓴 뒤에는 또 쓰는 것이 위험합니다."
  },
  {
    "id": "urdefhan",
    "name_ko": "우르데판",
    "name_en": "urdefhan",
    "type": "mechanic",
    "desc": "우르데판은 데이몬과 계약을 맺은 인간형으로, 피부가 투명하며 피를 마십니다."
  },
  {
    "id": "vampire",
    "name_ko": "뱀파이어",
    "name_en": "vampire",
    "type": "mechanic",
    "desc": "피에 굶주린 언데드 크리처로, 뱀파이어는 능력이 다양하고 파괴하기 어렵기로 악명 높습니다."
  },
  {
    "id": "vanara",
    "name_ko": "바나라",
    "name_en": "vanara",
    "type": "mechanic",
    "desc": "영장류 같은 특징과 물건을 감아쥘 수 있는 꼬리를 지닌, 호기심 많은 혈통입니다."
  },
  {
    "id": "vehicular",
    "name_ko": "탈것용",
    "name_en": "vehicular",
    "type": "mechanic",
    "desc": "차량용 무기는 탈것에 부착되거나 동물 탈것이 착용하며, 대개 탈것의 운전자나 동물 탈것의 주 기수만 쓸 수 있습니다. 운전자나 기수는 탈것을 조종하거나 동물 탈것을 이끄는 손으로 차량용 무기를 다룰 수 있습니다. 조종 장치(동물 탈것이면 고삐, 탈것이면 조향 장치)를 사용자의 손에서 쳐 내면 차량용 무기를 무장 해제할 수 있습니다."
  },
  {
    "id": "velstrac",
    "name_ko": "벨스트렉",
    "name_en": "velstrac",
    "type": "mechanic",
    "desc": "그림자 차원에서 온 악마 계열로, 고통과 괴로움과 이어져 있습니다. 모든 벨스트렉은 어떤 형태로든 섬뜩한 응시를 지닙니다."
  },
  {
    "id": "venomous",
    "name_ko": "유독한",
    "name_en": "venomous",
    "type": "mechanic",
    "desc": "이 무기는 맞힐 때마다 독을 주입합니다. 이 무기로 크리처를 맞히면 지속 독 피해 1을 추가로 줍니다. 무기에 상급 강타 룬이 있으면 지속 독 피해 2로 늘어납니다."
  },
  {
    "id": "versatile",
    "name_ko": "다용도",
    "name_en": "versatile",
    "type": "mechanic",
    "desc": "다용도 무기는 피해 항목에 적힌 것과 다른 유형의 피해를 줄 수 있습니다. 이 특성은 다른 피해 유형을 나타냅니다. 예를 들어 다용도 S인 관통 무기는 관통이나 참격 피해를 줄 수 있습니다. 공격할 때마다 피해 유형을 고릅니다."
  },
  {
    "id": "vigilante",
    "name_ko": "자경단원",
    "name_en": "vigilante",
    "type": "mechanic",
    "desc": "당신의 클래스 재주와 비질란테 재주는 비질란테 신분과 이어져 있어, 사회적 신분일 때 쓰면 비질란테라는 것이 드러날 위험이 있습니다. 신분이 대중에게 드러나면 비질란테 헌신의 변장 혜택을 잃지만, 막간 1주를 들여 새 사회적 신분을 만들 수 있습니다."
  },
  {
    "id": "virulent",
    "name_ko": "악성",
    "name_en": "virulent",
    "type": "mechanic",
    "desc": "악성 특성이 있는 고통은 없애기가 더 어렵습니다. 악성 고통의 단계를 1 낮추려면 내성 굴림에 두 번 연속 성공해야 합니다. 대성공해도 악성 고통의 단계는 2가 아니라 1만 낮아집니다."
  },
  {
    "id": "vishkanya",
    "name_ko": "비슈카냐",
    "name_en": "vishkanya",
    "type": "mechanic",
    "desc": "뱀 같은 특징과 강력한 독을 지닌 혈통입니다."
  },
  {
    "id": "visual",
    "name_ko": "시각",
    "name_en": "visual",
    "type": "mechanic",
    "desc": "시각 효과는 그것을 볼 수 있는 크리처에게만 영향을 줍니다. 이는 GM이 정한 효과의 보이는 부분에만 적용됩니다."
  },
  {
    "id": "volley",
    "name_ko": "곡사",
    "name_en": "volley",
    "type": "mechanic",
    "desc": "이 원거리 무기는 가까운 거리에서 효과가 떨어집니다. 적힌 거리 안에 있는 대상을 공격하면 –2 페널티를 받습니다."
  },
  {
    "id": "wand",
    "name_ko": "완드",
    "name_en": "wand",
    "type": "mechanic",
    "desc": "완드에는 주문 하나가 담겨 있으며, 하루에 한 번 그 주문을 시전할 수 있습니다."
  },
  {
    "id": "wandering",
    "name_ko": "떠도는",
    "name_en": "wandering",
    "type": "mechanic",
    "desc": "떠도는 특성은 특정 종류의 유령에 조율된 애니미스트 재주를 나타냅니다. 이런 재주를 고를 때는 그 선행 조건에 맞는 유령에 조율되어 있어야 하며, 그 결속에서 끌어낸 지식과 능력을 나타냅니다. 매일 준비 때 알고 있는 떠도는 재주를, 바꿀 재주를 얻었던 레벨에서 고를 수 있는 다른 떠도는 재주(평소처럼 더 낮은 레벨의 떠도는 재주 포함)로 재훈련할 수 있습니다. 새 재주의 다른 선행 조건은 모두 충족해야 합니다."
  },
  {
    "id": "wayang",
    "name_ko": "와양",
    "name_en": "wayang",
    "type": "mechanic",
    "desc": "저승 태생의 작은 종족입니다. 대지 강하 이후 골라리온으로 이주했습니다."
  },
  {
    "id": "werecreature",
    "name_ko": "웨어크리처",
    "name_en": "werecreature",
    "type": "mechanic",
    "desc": "동물, 인간형, 그 중간 형태를 오가며 모습을 바꾸는 크리처입니다."
  },
  {
    "id": "whetstone",
    "name_ko": "연마석",
    "name_en": "whetstone",
    "type": "mechanic",
    "desc": "숫돌은 무기의 효과를 높이려고 만든, 마법으로 강화한 소모품입니다."
  },
  {
    "id": "wight",
    "name_ko": "와이트",
    "name_en": "wight",
    "type": "mechanic",
    "desc": "와이트는 생명을 빨아들이며 매장지를 지키는 언데드 크리처입니다."
  },
  {
    "id": "wild-hunt",
    "name_ko": "와일드 헌트",
    "name_en": "wild-hunt",
    "type": "mechanic",
    "desc": "와일드 헌트 특성이 있는 크리처는 결코 14레벨보다 낮지 않습니다. 상급 암시야, 녹색 시야, 차원 적응, 야생의 응시, 본능적 협동, 냉철 약점, 식물이나 동물과 대화하는 능력, 그리고 각자의 와일드 헌트 연결을 지닙니다."
  },
  {
    "id": "witch",
    "name_ko": "위치",
    "name_en": "witch",
    "type": "mechanic",
    "desc": "위치 클래스의 능력을 나타냅니다."
  },
  {
    "id": "wizard",
    "name_ko": "위저드",
    "name_en": "wizard",
    "type": "mechanic",
    "desc": "위저드 클래스의 능력을 나타냅니다."
  },
  {
    "id": "wood",
    "name_ko": "나무",
    "name_en": "wood",
    "type": "mechanic",
    "desc": "목재 특성이 있는 효과는 나무를 만들어 내거나 다룹니다. 나무를 다루는 효과는 나무가 없는 지역에서는 효과가 없습니다. 이 특성이 있는 크리처는 주로 나무로 이루어졌거나 마법적 나무와 이어져 있습니다."
  },
  {
    "id": "wraith",
    "name_ko": "레이스",
    "name_en": "wraith",
    "type": "mechanic",
    "desc": "레이쓰는 공허 에너지가 스며든 비실체 언데드 크리처로, 모든 생명에 대한 증오에 이끌립니다."
  },
  {
    "id": "wyrwood",
    "name_ko": "와이어우드",
    "name_en": "wyrwood",
    "type": "mechanic",
    "desc": "와이어우드는 나무로 만들어 에온석이나 비슷한 마법석으로 움직이는, 지성 있는 작은 살아 있는 구조물입니다."
  },
  {
    "id": "xulgath",
    "name_ko": "줄가스",
    "name_en": "xulgath",
    "type": "mechanic",
    "desc": "지하에 사는 파충류 크리처로, 대개 암시야를 지니며 지독한 냄새를 풍깁니다."
  },
  {
    "id": "zombie",
    "name_ko": "좀비",
    "name_en": "zombie",
    "type": "mechanic",
    "desc": "살아 있는 살을 갈구하는, 무지성의 썩어 가는 시체 언데드입니다."
  }
];

// ═══════════════════════════════════════════════
//  PREREQ_GROUPS — FEAT_DB.prereq_group_id 1:N 정규화 (v528~)
//  같은 group_id 행 = 묶인 조건. logic=and(모두) / or(하나)
//  type: 능력치 enum / SKILLS.id / perception / lore / feat / ancestry / heritage / subclass / vision
// ═══════════════════════════════════════════════
const PREREQ_GROUPS = []; // v0.x~ dead — 선행조건 정본=prereqs_db.js(PREREQ_STRUCT). FEAT_DB.prereq_group_id 미설정으로 도달불가(가드 유지용 빈 배열).

// ═══════════════════════════════════════════════
//  EFFECT_GROUPS — FEAT_DB.effect_group_id 1:N 정규화 (v532~ Phase 3a)
//  공통 효과 + 옵션별 효과 (choiceEffects)를 단일 테이블에 통합.
//  group_id 패턴: eg-{feat.id} (공통) / eg-{feat.id}-{option.id} (옵션별)
//  컬럼: group_id, type, target (식별자 통합 — skill/spell/feat/action/weapon_name/vision/sense/save),
//        value, bonus_type, condition, tradition, ... (sparse)
//  weapons 배열은 행 펼침 (한 그룹에 weapon_familiarity 행 N개).
//  NOTE: display_note/damage_note는 FEAT_DB.auto_note/damage_note 컬럼으로 흡수.
// ═══════════════════════════════════════════════
const EFFECT_GROUPS = []; // v0.28~ 효과 단일화로 제거 — 정본=effects_db.js(build_effects.mjs). getEffectRows는 EFFECTS_DB[slug] 사용.

// ═══════════════════════════════════════════════
//  CHOICE_OPTIONS — FEAT_DB.choice_id 1:N 정규화 (v532~ Phase 3a)
//  옵션 행: choice_id, option_id, option_name, effect_group_id, is_default
//  custom + skill_defaults type만 옵션 행 보유.
//  나머지 type (skill/lore/spell_cantrip/spell_rank/feat_pick/weapon_pick/ancestry_pick/muse_pick/skill_fixed/skill_multi)은
//  런타임 쿼리(filter 메타 활용) — 옵션 행 없음.
// ═══════════════════════════════════════════════
const CHOICE_OPTIONS = []; // v0.28~ 제거 — choice는 effects_db.js EFFECTS_DB[slug].choice 로 통합.




// 상태이상 카탈로그 = data/derived/conditions.json 단일소스(DataManager 편집 가능, 하드코딩 폐기). name(한글)=저장 키 불변.
//   표시·조회용(페널티 수학은 state.conditions 값 별도) → cs_ui _loadConditions 로더가 채우고 buildConditions·활성표시 재렌더.
var CONDITIONS_DATA = [];   // var = 전역 객체 속성(cross-file 재할당 확실: cs_ui _loadConditions가 채움)

const SKILLS = [
  {
    "id": "acrobatics",
    "name": "곡예",
    "en": "Acrobatics",
    "attr": "dex"
  },
  {
    "id": "arcana",
    "name": "주문학",
    "en": "Arcana",
    "attr": "int"
  },
  {
    "id": "athletics",
    "name": "운동",
    "en": "Athletics",
    "attr": "str"
  },
  {
    "id": "crafting",
    "name": "제작",
    "en": "Crafting",
    "attr": "int"
  },
  {
    "id": "deception",
    "name": "기만",
    "en": "Deception",
    "attr": "cha"
  },
  {
    "id": "diplomacy",
    "name": "외교",
    "en": "Diplomacy",
    "attr": "cha"
  },
  {
    "id": "intimidation",
    "name": "위협",
    "en": "Intimidation",
    "attr": "cha"
  },
  {
    "id": "medicine",
    "name": "의학",
    "en": "Medicine",
    "attr": "wis"
  },
  {
    "id": "nature",
    "name": "자연학",
    "en": "Nature",
    "attr": "wis"
  },
  {
    "id": "occultism",
    "name": "오컬티즘",
    "en": "Occultism",
    "attr": "int"
  },
  {
    "id": "performance",
    "name": "공연",
    "en": "Performance",
    "attr": "cha"
  },
  {
    "id": "religion",
    "name": "종교학",
    "en": "Religion",
    "attr": "wis"
  },
  {
    "id": "society",
    "name": "사회",
    "en": "Society",
    "attr": "int"
  },
  {
    "id": "stealth",
    "name": "은신",
    "en": "Stealth",
    "attr": "dex"
  },
  {
    "id": "survival",
    "name": "생존",
    "en": "Survival",
    "attr": "wis"
  },
  {
    "id": "thievery",
    "name": "도둑질",
    "en": "Thievery",
    "attr": "dex"
  }
];

const SKILL_NAME_MAP = {
  "곡예": "acrobatics",
  "주문학": "arcana",
  "운동": "athletics",
  "제작": "crafting",
  "기만": "deception",
  "외교": "diplomacy",
  "위협": "intimidation",
  "의학": "medicine",
  "자연학": "nature",
  "자연": "nature",
  "오컬티즘": "occultism",
  "공연": "performance",
  "종교학": "religion",
  "사회": "society",
  "은신": "stealth",
  "생존": "survival",
  "도둑질": "thievery"
};

// 행동 큐레이션(ACTION_DB: 그룹 cat_label·비용요건·기술게이트)은 data/derived/action_curation.json로 이관
// (PF2eAction.curatedList/getCuration). 표시데이터는 FVTT actions 오버레이 단일 소스.

const CONDITIONS = [
  "실명",
  "파손",
  "서투름",
  "은폐",
  "혼란",
  "지배",
  "눈부심",
  "실청",
  "파멸",
  "탈력",
  "빈사",
  "약화",
  "매혹",
  "피로",
  "무방비",
  "도주",
  "우호적",
  "공포",
  "붙잡힘",
  "협조적",
  "숨겨짐",
  "이동 불가",
  "무관심",
  "투명",
  "발각됨",
  "마비",
  "석화",
  "넘어짐",
  "가속",
  "포박",
  "메스꺼움",
  "둔화",
  "기절",
  "현기증",
  "무의식",
  "미탐지",
  "비우호적",
  "존재 미인지",
  "부상"
];

// 능력치 enum + 한글 매핑 (전역 사용)
const ATTRIBUTES = ['str','dex','con','int','wis','cha'];
const ATTR_KO = { str:'근력', dex:'민첩', con:'건강', int:'지능', wis:'지혜', cha:'매력' };
const ATTR_EN = { str:'STR', dex:'DEX', con:'CON', int:'INT', wis:'WIS', cha:'CHA' };

// PROF_RANKS 제거(v0.x~ 죽은코드, 참조 0). 숙련 라벨↔값은 RANK_LABELS/RANK_KO 사용.

// ═══════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════

let state = {
  selectedClass: null,
  selectedSubclass: null,
  selectedAncestry: null,
  selectedBackground: null,
  selectedHeritage: null,
  portrait: null,   // base64 초상 (시트 표시 + 맵 토큰 img 출처)
  // PF2e Remaster boost tracking
  boosts: {
    ancFixed: [],    // fixed from ancestry (auto)
    ancFlaw:  [],    // flaws from ancestry (auto)
    ancFree:  [],    // free boost from ancestry (user picks)
    bg:       [],    // 2 background boosts (user picks)
    cls:      null,  // class key attr (auto)
    lv1:      [],    // level 1 free boosts (user picks, max 4, all diff)
    lv5:      [],
    lv10:     [],
    lv15:     [],
    lv20:     [],
  },
  weapons: [],
  equip: [],
  spells: {cantrip:[], known:[], focus:[], innate:[]},
  cantripSlots: 5,
  spellSlots: {},
  spellSlotsUsed: {},
  signatureSpells: {},  // {rank: spellName} — 대표 주문 (3레벨~)
  familiarSpells: null, // {cantrip:[], 1:[], 2:[], ...} — 사역마/주문서가 아는 주문 (prepared caster)
  preparedSpells: null, // {cantrip:[], 1:[], 2:[], ...} — 슬롯에 준비된 주문 (중복 가능, null=빈)
  feats: {special:[], ancestry:[], class:[], general:[], skill:[], archetype:[], other:[]},
  customLores: [],  // 플레이어가 지식 편집 모달로 추가하는 커스텀 지식 [{name, rank}] (부여 지식과 별도)
  classSkillChoices: [],  // 택1 클래스 스킬(파이터 곡예/운동 등) 선택값 — choice_skill_groups 병렬 배열 [skillId,...]
  conditions: {},
  growth: {},  // level-by-level progression
  // Class-specific choices
  deity: null,           // deity ID (cleric)
  divineFont: null,      // 'heal' or 'harm' (cleric)
  sanctification: null,  // 'holy' or 'unholy' (cleric)
  divineFontUsed: 0,     // how many divine font slots used today
  bloodlineExemplar: null, // 소서러 혈통 표본/원소/지니 유형 선택(name_en, 드라코닉=전통+2번째 기술)
  classFeatureChoices: {}, // 클래스 특성 인라인 선택(slug→option_id, 예: voice-of-nature→animal-empathy)
};

let modalType = null;
let modalSelected = null;

