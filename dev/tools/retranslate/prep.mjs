// node tools/retranslate/prep.mjs <cat> <out.txt> [--cat general,skill] [--trait fighter] [--lv 1-4] [--max 글자수] [--stat]
// 6권 항목 중 아직 안 한 것(done/에 _id가 없는 것)을 뽑는다. 원문이 같은 항목은 하나만 나온다(apply가 모두에 적용).
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const H = path.dirname(fileURLToPath(import.meta.url)), DEV = path.join(H, '../..');
const PF = (await import(path.join(DEV, 'cs_pf2e.js'))).default;
const [cat, out] = process.argv.slice(2); const opt = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? (process.argv[i + 1] || '1') : null; };
for (const c of ['conditions', 'actions', 'spells', 'feats', 'equipment', 'heritages', 'ancestries', 'backgrounds', 'deities', 'classes', 'effects']) { try { await PF.loadCategory(c); } catch (e) {} }
const books = JSON.parse(fs.readFileSync(path.join(DEV, 'data/derived/allowed_content.json'), 'utf8')).allowed_books;
const all = JSON.parse(fs.readFileSync(path.join(DEV, `data/store/${cat}.json`), 'utf8'));
const done = new Set(); for (const f of fs.readdirSync(path.join(H, 'done'))) for (const m of fs.readFileSync(path.join(H, 'done', f), 'utf8').matchAll(/^#(\w{16})/gm)) done.add(m[1]);
const doneEn = new Set(all.filter(d => done.has(d._id)).map(d => d._desc_en)); const seen = new Set();
const [lo, hi] = (opt('lv') || '0-99').split('-').map(Number), cs = opt('cat')?.split(','), tr = opt('trait')?.split(',');
let rows = all.filter(d => { const s = d.system, l = s.level?.value ?? 0, t = s.traits?.value || [];
  if (!d._desc_en || done.has(d._id) || doneEn.has(d._desc_en) || seen.has(d._desc_en) || !books.includes(s.publication?.title)) return false;
  if (opt('pack') && !opt('pack').split(',').includes(d._pack)) return false; if (cs && !cs.includes(s.category)) return false; if (tr && !tr.some(x => t.includes(x))) return false; if (l < lo || l > hi) return false; seen.add(d._desc_en); return true; });
rows.sort((a, b) => (a.system.level?.value ?? 0) - (b.system.level?.value ?? 0) || (a.name_en < b.name_en ? -1 : 1));
console.log('남음', rows.length, '글자', rows.reduce((n, d) => n + d._desc_en.length, 0));
if (opt('stat')) process.exit();
const max = +(opt('max') || 26000); let o = '', n = 0;
for (const d of rows) {
  const t = PF.bakeEntityLinks(d._desc_en).replace(/@link\[actions\./g, '{a:').replace(/@link\[conditions\./g, '{c:').replace(/@link\[feats\./g, '{f:').replace(/@link\[spells\./g, '{s:').replace(/@link\[equipment\./g, '{e:').replace(/@link\[effects\./g, '{x:').replace(/(\{[acfsex]:[a-z0-9-]+)\]\{([^}]*)\}/g, (m, a, l) => a + (/\d+$/.test(l) ? '|' + l.match(/\d+$/)[0] : '') + '}')
    .replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g, '‹$1›').replace(/<\/p>\s*<p>/g, '\n').replace(/<\/?p>/g, '\n').replace(/<\/?strong>/g, '*').replace(/<hr\s*\/?>/g, '\n---\n').replace(/\n\s*\n+/g, '\n').trim();
  const row = `#${d._id} ${d.name_en} | ${d.name_ko}\n${t}\n`; if (o && o.length + row.length > max) break; o += row; n++;
}
fs.writeFileSync(out, o); console.log('뽑음', n, o.length);
