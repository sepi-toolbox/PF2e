#!/usr/bin/env node
/* build_barbarian_instincts.mjs — 바바리안 본능(Instinct) 「항목 읽는 법」 가이드 = data/derived/barbarian_instincts.json (guide만).
 *   드루이드 교단·레인저 사냥 방식 가이드와 동일 패턴. 런타임 BARBARIAN_INSTINCT_GUIDE(class_features_db)를
 *   loadBarbarianInstincts(cs_pf2e_class)가 채움 → 모달 「본능 항목 읽는 법」.
 *   본능별 flavor·본능 능력·특화·분노 저항은 FVTT _desc_ko(subclasses.json)가 이미 완비 → desc 재작성 없이 가이드만 추가.
 *   바바리안은 주문 없는 클래스 → 전통/주문 없음. 본능은 분노(Rage) 기반 전투 능력.
 *   정본 = Player Core 2(PZO12004) 「Barbarian — Instinct / Instinct Ability / Specialization Ability / Raging Resistance」.
 *   실행: cd dev && node tools/derive/build_barbarian_instincts.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV = path.resolve(__dirname, '..', '..');

const guide = JSON.parse(fs.readFileSync(new URL('./guides_ko.json', import.meta.url), 'utf8')).barbarian_instincts;   // 안내문은 guides_ko.json 한 곳

fs.writeFileSync(path.join(DEV, 'data/derived/barbarian_instincts.json'), JSON.stringify({ guide, note: '바바리안 본능 가이드(항목 읽는 법). 본능별 능력은 subclasses.json(FVTT _desc_ko) 소유. 바바리안=주문 없음.' }, null, 1) + '\n');
console.log(`✔ barbarian_instincts.json — guide ${guide.length}항목`);
