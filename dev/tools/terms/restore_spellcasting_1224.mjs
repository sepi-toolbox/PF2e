// 「주문시전(명사)」 복원 (2026-12-24)
//   12-22에 사용자와 정한 구분: Spellcasting(명사) = 주문시전·주문시전자 / Cast a Spell(행동) = 주문 시전.
//   v0.416에서 이것을 전부 「주문 시전」으로 합친 것은 잘못이었다. 바뀌기 전 판(ffe43db)과 자리별로 맞춰,
//   그때 붙여 쓰던 자리만 되돌린다. node tools/terms/restore_spellcasting_1224.mjs [--write]
import fs from 'fs'; import { execSync } from 'child_process';
const ROOT = new URL('../../', import.meta.url).pathname; const W = process.argv.includes('--write'); const PRE = 'ffe43db';
const files = execSync(`git -C ${ROOT} diff --name-only ${PRE} -- .`, { encoding: 'utf8' }).split('\n').filter(f => /^dev\/.+\.(json|js)$/.test(f) && !/changelog\.js|old_names\.json|tools\//.test(f));
const RE = /주문 ?시전/g; let total = 0, skipped = [];
const restore = (old, cur) => { const a = old.match(RE) || [], b = cur.match(RE) || []; if (a.length !== b.length) return null; let i = 0, k = 0; const out = cur.replace(RE, m => { const o = a[i++]; if (o === '주문시전' && m === '주문 시전') { k++; return '주문시전'; } return m; }); return { out, k }; };
for (const gf of files) {
  const f = ROOT + gf.replace(/^dev\//, ''); if (!fs.existsSync(f)) continue; const cur = fs.readFileSync(f, 'utf8'); if (!/주문 시전/.test(cur)) continue;
  let old; try { old = execSync(`git -C ${ROOT} show ${PRE}:${gf}`, { encoding: 'utf8', maxBuffer: 1 << 30 }); } catch (e) { continue; }
  if (!/주문시전/.test(old)) continue;
  let res = restore(old, cur), how = '통째';
  if (!res && /data\/store\/.+\.json$/.test(f)) { // 항목별로 맞춘다
    how = '항목별'; const O = new Map(JSON.parse(old).map(r => [r._id || r.name_en, r])); const C = JSON.parse(cur); let out = cur, k = 0, miss = 0;
    for (const r of C) { const o = O.get(r._id || r.name_en); if (!o) continue; for (const key of ['name_ko', '_desc_ko']) { const cv = r[key], ov = o[key]; if (typeof cv !== 'string' || typeof ov !== 'string' || !/주문 시전/.test(cv) || !/주문시전/.test(ov)) continue;
      const x = restore(ov, cv); if (!x) { miss++; skipped.push(gf + ' :: ' + r.name_en + ' (' + key + ')'); continue; } if (!x.k) continue;
      const a = JSON.stringify(cv).slice(1, -1), b = JSON.stringify(x.out).slice(1, -1); if (!out.includes(a)) continue; out = out.split(a).join(b); k += x.k; } }
    res = { out, k };
  }
  if (!res) { skipped.push(gf + ' (자리 수가 다름)'); continue; }
  if (res.k) { if (f.endsWith('.json')) JSON.parse(res.out); if (W) fs.writeFileSync(f, res.out); total += res.k; console.log(`${W ? '씀' : '시험'} ${gf.replace(/^dev\//, '')} ${res.k}곳 (${how})`); }
}
console.log('복원 ' + total + '곳'); if (skipped.length) console.log('못 맞춘 것:\n  ' + skipped.join('\n  '));
