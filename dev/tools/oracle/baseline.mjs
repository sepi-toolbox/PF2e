// 정답지에 든 "표본을 만들 때 앱 화면에 있던 수치"(app)를 Foundry 수치와 대조한다. 사용: node baseline.mjs [--rows]
//   재설계 전 기준선(70%)은 처음 정답지(커밋 4074d9c)로 잰 값이다. 지금 정답지는 v0.331 앱으로 다시 만들었으므로(85d0412)
//   여기 나오는 값은 "선택에 답하기 전의 새 앱"이고, 숙련 등급 칸은 빌더의 작업용 값이라 낮게 나온다. 지금 정확도는 core_test·app_screen_test 로 본다.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { compare, summarize, printSummary } from './compare.mjs';
const G = path.join(path.dirname(fileURLToPath(import.meta.url)), 'golden');
const all = fs.readdirSync(G).filter(x => x.endsWith('.json')).sort().map(f => { const g = JSON.parse(fs.readFileSync(path.join(G, f), 'utf8')); return { id: g.id, rows: compare(g.app, g.foundry.stats) }; });
const s = summarize(all); printSummary(s, '표본을 만들 때의 앱 수치 ⇔ Foundry'); console.log('  완전 일치:', s.full.join(', '));
if (process.argv.includes('--rows')) for (const { id, rows } of all) for (const r of rows) if (!r.ok) console.log(id, r.key, r.got, '→', r.want);
