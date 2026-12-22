#!/usr/bin/env node
/* build_rogue_rackets.mjs — 로그 라켓(Rogue's Racket) 「항목 읽는 법」 가이드 = data/derived/rogue_rackets.json (guide만).
 *   드루이드 교단·레인저 사냥 방식 가이드와 동일 패턴. 런타임 ROGUE_RACKET_GUIDE(class_features_db)를
 *   loadRogueRackets(cs_pf2e_class)가 채움 → 모달 「라켓 항목 읽는 법」.
 *   라켓별 정본 flavor·효과·기술·핵심 능력치는 subclasses_curated → build_subclasses가 소유. 여기선 공통 가이드만.
 *   로그는 주문 없는 클래스(비전 트릭스터=APG 미보유 라켓, 제거됨). 라켓은 은밀 공격과 결합하는 전투·기술 이점.
 *   정본 = Player Core(PZO12001) 「Rogue — Rogue's Racket / Sneak Attack」. 실행: cd dev && node tools/derive/build_rogue_rackets.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV = path.resolve(__dirname, '..', '..');

const guide = JSON.parse(fs.readFileSync(new URL('./guides_ko.json', import.meta.url), 'utf8')).rogue_rackets;   // 안내문은 guides_ko.json 한 곳

fs.writeFileSync(path.join(DEV, 'data/derived/rogue_rackets.json'), JSON.stringify({ guide, note: '로그 수법 가이드(항목 읽는 법). 수법별 효과는 subclasses.json 소유. 로그=주문 없음(비전 트릭스터=APG 미보유, 제거).' }, null, 1) + '\n');
console.log(`✔ rogue_rackets.json — guide ${guide.length}항목`);
