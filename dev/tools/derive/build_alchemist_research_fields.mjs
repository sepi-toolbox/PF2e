#!/usr/bin/env node
/* build_alchemist_research_fields.mjs — 연금술사 연구 분야(Research Field) 「항목 읽는 법」 가이드 = data/derived/alchemist_research_fields.json (guide만).
 *   바바리안 본능 가이드와 동일 패턴(desc는 이미 FVTT _desc_ko가 충실 → 재작성 없이 가이드+런타임만).
 *   런타임 ALCHEMIST_RESEARCH_FIELD_GUIDE(class_features_db)를 loadAlchemistResearchFields(cs_pf2e_class)가 채움 → 모달 「연구 분야 항목 읽는 법」.
 *   분야별 정본 제조법·연구 혜택·전투용 약병·분야 발견은 subclasses.json(FVTT _desc_ko) 소유. 여기선 공통 가이드만.
 *   연금술사 = 주문 없음(고급 연금술·다용도 약병 기반). 핵심 능력치=지능.
 *   정본 = Player Core 2(PZO12004) 「Alchemist — Research Field / Advanced Alchemy / Versatile Vials / Quick Alchemy」. 실행: cd dev && node tools/derive/build_alchemist_research_fields.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV = path.resolve(__dirname, '..', '..');

const guide = JSON.parse(fs.readFileSync(new URL('./guides_ko.json', import.meta.url), 'utf8')).alchemist_research_fields;   // 안내문은 guides_ko.json 한 곳

fs.writeFileSync(path.join(DEV, 'data/derived/alchemist_research_fields.json'), JSON.stringify({ guide, note: '연금술사 연구 분야 가이드(항목 읽는 법). 분야별 상세는 subclasses.json(FVTT _desc_ko) 소유. 연금술사=주문 없음, 핵심 능력치=지능.' }, null, 1) + '\n');
console.log(`✔ alchemist_research_fields.json — guide ${guide.length}항목`);
