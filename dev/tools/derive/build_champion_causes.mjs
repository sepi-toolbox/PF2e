#!/usr/bin/env node
/* build_champion_causes.mjs — 챔피언 원인(Cause) 「항목 읽는 법」 가이드 = data/derived/champion_causes.json (guide만).
 *   드루이드 교단·레인저 사냥 방식 가이드와 동일 패턴. 런타임 CHAMPION_CAUSE_GUIDE(class_features_db)를
 *   loadChampionCauses(cs_pf2e_class)가 채움 → 모달 「원인 항목 읽는 법」.
 *   원인별 정본 flavor·성별화·신조/금기·챔피언 반응은 subclasses.json(build_subclasses champion 브랜치)이 소유. 여기선 공통 가이드만.
 *   챔피언 = 신격 + 성별화 + 원인 + 헌신 주문(모달 인라인 컨트롤). 신격 시전(매력).
 *   정본 = Player Core 2(PZO12004) 「Champion — Deity, Sanctification, and Cause / Devotion Spells / Blessing of the Devoted」.
 *   실행: cd dev && node tools/derive/build_champion_causes.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV = path.resolve(__dirname, '..', '..');

const guide = JSON.parse(fs.readFileSync(new URL('./guides_ko.json', import.meta.url), 'utf8')).champion_causes;   // 안내문은 guides_ko.json 한 곳

fs.writeFileSync(path.join(DEV, 'data/derived/champion_causes.json'), JSON.stringify({ guide, note: '챔피언 원인 가이드(항목 읽는 법). 원인별 신조/금기/반응은 subclasses.json 소유. 신격·성별화·헌신 주문=모달 인라인. 「축복받은 X」=2레벨 헌신자의 축복(원인 아님).' }, null, 1) + '\n');
console.log(`✔ champion_causes.json — guide ${guide.length}항목`);
