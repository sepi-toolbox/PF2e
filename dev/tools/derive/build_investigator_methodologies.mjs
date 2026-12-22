#!/usr/bin/env node
/* build_investigator_methodologies.mjs — 수사관 방법론(Methodology) 「항목 읽는 법」 가이드 = data/derived/investigator_methodologies.json (guide만).
 *   교단·원인·본능 가이드와 동일 패턴. 런타임 INVESTIGATOR_METHODOLOGY_GUIDE(class_features_db)를
 *   loadInvestigatorMethodologies(cs_pf2e_class)가 채움 → 모달 「방법론 항목 읽는 법」.
 *   방법론별 정본 flavor·기술·재주·능력·행동은 subclasses.json(build_subclasses investigator 브랜치)이 소유. 여기선 공통 가이드만.
 *   수사관 = 주문 없음(계략 세우기 + 방법론 기반). 핵심 능력치=지능(고정).
 *   정본 = Player Core 2(PZO12004) 「Investigator — Methodology / Devise a Stratagem」. 실행: cd dev && node tools/derive/build_investigator_methodologies.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV = path.resolve(__dirname, '..', '..');

const guide = JSON.parse(fs.readFileSync(new URL('./guides_ko.json', import.meta.url), 'utf8')).investigator_methodologies;   // 안내문은 guides_ko.json 한 곳

fs.writeFileSync(path.join(DEV, 'data/derived/investigator_methodologies.json'), JSON.stringify({ guide, note: '수사관 방법론 가이드(항목 읽는 법). 방법론별 상세는 subclasses.json 소유. 수사관=주문 없음(계략 세우기 기반), 핵심 능력치=지능 고정.' }, null, 1) + '\n');
console.log(`✔ investigator_methodologies.json — guide ${guide.length}항목`);
