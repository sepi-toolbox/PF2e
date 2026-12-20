// 정답지에 든 "옛 앱 수치"를 Foundry 수치와 대조해 기준선을 낸다. 사용: node baseline.mjs [--rows]
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { compare, summarize, printSummary } from './compare.mjs';
const G = path.join(path.dirname(fileURLToPath(import.meta.url)), 'golden');
const all = fs.readdirSync(G).filter(x => x.endsWith('.json')).sort().map(f => { const g = JSON.parse(fs.readFileSync(path.join(G, f), 'utf8')); return { id: g.id, rows: compare(g.app, g.foundry.stats) }; });
const s = summarize(all); printSummary(s, '옛 앱 ⇔ Foundry (기준선)'); console.log('  완전 일치:', s.full.join(', '));
if (process.argv.includes('--rows')) for (const { id, rows } of all) for (const r of rows) if (!r.ok) console.log(id, r.key, r.got, '→', r.want);
