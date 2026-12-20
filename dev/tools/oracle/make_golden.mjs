// <작업 폴더>/corpus + oracle → golden/<id>.json (저장소에 두는 정답지).
// 한 파일 = 표본 설정, 옛 저장 형식(앱이 만든 캐릭터), Pathbuilder 내보내기, 만들 때의 앱 수치, Foundry 수치·아이템·선택.
import fs from 'fs'; import path from 'path'; import { WORK, HERE } from './lib.mjs';
const C = path.join(WORK, 'corpus'), O = path.join(WORK, 'oracle'), G = path.join(HERE, 'golden'); fs.mkdirSync(G, { recursive: true });
const RANK = { 0: 0, 2: 1, 4: 2, 6: 3, 8: 4 }; const rk = x => RANK[parseInt(x || 0)] ?? 0;
const slim = o => { if (!o || typeof o !== 'object') return o; const { desc, img, ...rest } = o; return rest; };
let n = 0;
for (const f of fs.readdirSync(C).filter(x => x.endsWith('.json')).sort()) {
  const id = f.slice(0, -5); const op = path.join(O, f); if (!fs.existsSync(op)) continue;
  const c = JSON.parse(fs.readFileSync(path.join(C, f), 'utf8')), o = JSON.parse(fs.readFileSync(op, 'utf8')); if (o.error) { console.log('건너뜀(가져오기 오류)', id); continue; }
  const save = JSON.parse(JSON.stringify(c.data)); save.portrait = null;
  for (const w of save.weapons || []) if (w._dbData) w._dbData = slim(w._dbData);
  for (const e of save.equip || []) if (e._data) e._data = slim(e._data);
  const a = c.stats, p = a.profs, build = c.exp.json.build;
  const app = { hp: a.hp, ac: a.ac, fort: a.fort, ref: a.ref, will: a.will, perception: a.perception, classDC: a.classDC, speed: a.speed, abilities: a.abilities, skills: a.skills,
    skillRanks: Object.fromEntries(Object.entries(a.skillRanks).map(([k, v]) => [k, rk(v)])),
    ranks: { fort: rk(p.fort), ref: rk(p.ref), will: rk(p.will), perception: rk(p.perc), classDC: rk(p.classdc), spellcasting: rk(p.spatk),
      attacks: { simple: rk(p.weaponSimple), martial: rk(p.weaponMartial), advanced: rk(p.weaponAdvanced), unarmed: rk(p.weaponUnarmed) },
      defenses: { light: rk(p.armorLight), medium: rk(p.armorMedium), heavy: rk(p.armorHeavy), unarmored: rk(p.armorUnarmored) } },
    casting: build.spellCasters.length ? [{ dc: a.spellDC, atk: a.spellAtk, slots: Object.fromEntries(build.spellCasters[0].perDay.map((v, i) => [i, v]).filter(([i, v]) => i > 0 && v)) }] : [],
    strikes: Object.fromEntries((save.weapons || []).map((w, i) => { const st = a.strikes[i]; const slug = w._dbData?.id; if (!st || !slug) return null; let h = st.hit; if (h && typeof h === 'object') h = h.total ?? h.hit; return [slug, { mod: h, dmg: st.dmg?.str }]; }).filter(Boolean)) };
  const out = { id, cfg: c.cfg, picked: c.picked, heritage: c.her, subclass: c.sub && { id: c.sub.id, en: c.sub.en }, save, build, app,
    foundry: { stats: o.stats, items: o.items, choices: o.choices, prompts: o.prompts, bad: o.bad } };
  fs.writeFileSync(path.join(G, f), JSON.stringify(out)); n++;
}
console.log('정답지', n, '개 →', G);
