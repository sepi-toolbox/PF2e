// dump_actors.mjs 가 뽑은 Foundry 캐릭터 파일을 줄여 저장소에 둔다 → tools/oracle/actors/<id>.json (+ 경우 파일은 <이름>.check.json)
//   설명·그림·판본 정보처럼 가져오기가 읽지 않는 것만 뺀다. 구조는 Foundry의 「데이터 내보내기」 파일 그대로다.
// 사용: node make_actor_fixtures.mjs
import fs from 'fs'; import path from 'path'; import { HERE, WORK } from './lib.mjs';
const SRC = path.join(WORK, 'actors'), OUT = path.join(HERE, 'actors'); fs.mkdirSync(OUT, { recursive: true });
const DROP = ['description', 'publication', '_migration', 'identification', 'subfeatures', 'price', 'material', 'hp', 'hardness', 'size', 'prerequisites', 'actionType', 'actions', 'onlyLevel1', 'maxTakable', 'damage', 'defense', 'area', 'range', 'target', 'time', 'duration', 'cost', 'requirements', 'counteraction', 'heightening', 'items', 'additionalLanguages', 'flaws', 'reach', 'speed', 'vision', 'hands', 'ancestryFeatLevels', 'classFeatLevels', 'generalFeatLevels', 'skillFeatLevels', 'skillIncreaseLevels', 'attacks', 'defenses', 'savingThrows', 'perception', 'spellcasting', 'keyAbility', 'trainedSkills_', 'usage', 'bulk', 'splashDamage', 'bonus', 'bonusDamage', 'uses', 'spell', 'specific', 'subitems', 'stackGroup', 'apex'];
let total = 0, n = 0;
for (const f of fs.readdirSync(SRC).filter(x => x.endsWith('.json')).sort()) {
  if (f.endsWith('.check.json')) { fs.copyFileSync(path.join(SRC, f), path.join(OUT, f)); continue; }
  const a = JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8'));
  const sys = JSON.parse(JSON.stringify(a.system)); if (sys.details) { delete sys.details.biography; } delete sys._migration; delete sys.exploration; delete sys.pfs;
  const out = { name: a.name, type: a.type, system: sys, flags: { exportSource: (a.flags || {}).exportSource || null },
    items: a.items.map(i => {
      const s = Object.assign({}, i.system); for (const k of DROP) delete s[k];
      s.rules = (i.system.rules || []).filter(r => r && (r.key === 'ChoiceSet' || r.key === 'RollOption') && r.selection != null).map(r => ({ key: r.key, flag: r.flag, option: r.option, selection: r.selection }));
      if (i.type === 'ancestry') s.languages = i.system.languages;
      const fl = {}; if (i.flags && i.flags.pf2e) { fl.pf2e = {}; for (const k of ['rulesSelections', 'grantedBy']) if (i.flags.pf2e[k]) fl.pf2e[k] = i.flags.pf2e[k]; }
      return { _id: i._id, name: i.name, type: i.type, system: s, flags: fl };
    }) };
  const txt = JSON.stringify(out); fs.writeFileSync(path.join(OUT, f), txt + '\n'); total += txt.length; n++;
}
console.log(n, '개 ·', Math.round(total / 1024), 'KB →', OUT);
