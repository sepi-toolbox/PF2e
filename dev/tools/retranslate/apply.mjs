// node tools/retranslate/apply.mjs <cat> <번역.txt> [--write]   (번역 줄 `#_id 새이름`이면 한글 이름도 바꾼다)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const H = path.dirname(fileURLToPath(import.meta.url)), DEV = path.join(H, '../..'), PF = (await import(path.join(DEV, 'cs_pf2e.js'))).default;
const [cat, KO] = process.argv.slice(2), w = process.argv.includes('--write'), fp = path.join(DEV, `data/store/${cat}.json`);
const CATS = ['conditions', 'actions', 'spells', 'feats', 'equipment', 'heritages', 'ancestries', 'backgrounds', 'deities', 'classes', 'effects'];
for (const c of CATS) { try { await PF.loadCategory(c); } catch (e) {} }
const C = { a: 'actions', c: 'conditions', f: 'feats', s: 'spells', e: 'equipment', h: 'heritages', n: 'ancestries', x: 'effects', d: 'deities', k: 'classes', b: 'backgrounds' };
const isBlock = l => /^<\/?(?:table|thead|tbody|tr|td|th|ul|ol|li|h\d|p|hr|div|section|blockquote)\b/i.test(l);
const bold = l => isBlock(l) ? l.replace(/(<(?:li|td|th|p)[^>]*>)\*([^*<]+)\*/g, '$1<strong>$2</strong>') : l.replace(/\*([^*\n<]+)\*/g, '<strong>$1</strong>');
const html = t => t.split('\n').map(l => l.trim()).filter(Boolean).map(l => l === '---' ? '<hr />' : isBlock(l) ? bold(l) : `<p>${bold(l)}</p>`).join('\n');
const link = t => t.replace(/\{([a-z]):([a-z0-9-]+)(?:\|(\d+))?\}/g, (m, c, s, n) => `@link[${C[c]}.${s}]` + (n ? `{${n}}` : ''));
const L = s => [...new Set([...s.matchAll(/@link\[([^\]]+)\]/g)].map(m => m[1]))].sort();
const WN = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, once: 1, twice: 2, half: 2, quarter: 4, first: 1, second: 2, third: 3, single: 1, both: 2, a: 1, an: 1, double: 2, each: 1 };
const num = s => new Set((s.replace(/@UUID\[[^\]]*\]|@link\[[^\]]*\]|<[^>]+>/g, '').match(/\d+/g) || []));
const raw = fs.readFileSync(fp, 'utf8'), nl = raw.endsWith('\n') ? '\n' : '', j = JSON.parse(raw), ind = [undefined, 1, 2].find(k => JSON.stringify(j, null, k) + nl === raw); if (ind === undefined && JSON.stringify(j) + nl !== raw) throw 'format';
const by = Object.fromEntries(j.map(d => [d._id, d])), same = {}; for (const d of j) (same[d._desc_en] ||= []).push(d);
let n = 0, m = 0, ren = [];
for (const s of fs.readFileSync(KO, 'utf8').split(/^#(?=\w{16}\b)/m).slice(1)) {
  const id = s.slice(0, 16), i = s.indexOf('\n'), nm = s.slice(16, i).trim(), d = by[id]; if (!d) { console.log('모름', id); continue; }
  const h = html(link(s.slice(i + 1))), en = PF.bakeEntityLinks(d._desc_en), a = L(en), b = L(h);
  const x = a.filter(v => !b.includes(v)), y = b.filter(v => !a.includes(v)); if (x.length || y.length) console.log('링크', d.name_en, '빠짐', x.join(), '더함', y.join());
  const ne = num(en), nk = num(h), words = new Set((en.toLowerCase().match(/[a-z]+/g) || []).map(v => WN[v]).filter(Boolean).map(String));
  const p = [...ne].filter(v => !nk.has(v)), q = [...nk].filter(v => !ne.has(v) && !words.has(v)); if (p.length || q.length) console.log('숫자', d.name_en, '빠짐', p.join(), '더함', q.join());
  if (/\{[a-z]:|\*[^*<]+\*|[‹›]|@(Check|Damage|Template|UUID)/.test(h)) console.log('표기', d.name_en);
  for (const t of same[d._desc_en]) { t._desc_ko = h; m++; } n++;
  if (nm && nm !== d.name_ko) { ren.push(`${d.name_en}: ${d.name_ko} → ${nm}`); const old = d.name_ko; for (const t of same[d._desc_en]) if (t.name_en === d.name_en) t.name_ko = nm; }
}
console.log(`적용 ${n} (같은 원문 포함 ${m})`); if (ren.length) console.log(ren.join('\n')); if (w) fs.writeFileSync(fp, JSON.stringify(j, null, ind) + nl);
