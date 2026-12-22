#!/usr/bin/env node
/* build_swashbuckler_styles.mjs — 스워시버클러 스타일(Style) 「항목 읽는 법」 가이드 = data/derived/swashbuckler_styles.json (guide만).
 *   교단·원인·본능 가이드와 동일 패턴. 런타임 SWASHBUCKLER_STYLE_GUIDE(class_features_db)를
 *   loadSwashbucklerStyles(cs_pf2e_class)가 채움 → 모달 「스타일 항목 읽는 법」.
 *   스타일별 정본 flavor·기술·재주·허세 행동은 subclasses.json(build_subclasses swashbuckler 브랜치)이 소유. 여기선 공통 가이드만.
 *   스워시버클러 = 주문 없음(판아슈·정밀 타격·마무리 기반). 핵심 능력치=민첩(고정).
 *   정본 = Player Core 2(PZO12004) 「Swashbuckler — Panache / Precise Strike / Swashbuckler's Style」. 실행: cd dev && node tools/derive/build_swashbuckler_styles.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEV = path.resolve(__dirname, '..', '..');

const guide = JSON.parse(fs.readFileSync(new URL('./guides_ko.json', import.meta.url), 'utf8')).swashbuckler_styles;   // 안내문은 guides_ko.json 한 곳

fs.writeFileSync(path.join(DEV, 'data/derived/swashbuckler_styles.json'), JSON.stringify({ guide, note: '스워시버클러 스타일 가이드(항목 읽는 법). 스타일별 상세는 subclasses.json 소유. 스워시버클러=주문 없음(판아슈 기반), 핵심 능력치=민첩 고정.' }, null, 1) + '\n');
console.log(`✔ swashbuckler_styles.json — guide ${guide.length}항목`);
