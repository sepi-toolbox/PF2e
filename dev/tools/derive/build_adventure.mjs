// 모험 아이템(마스터만 줄 수 있는 것) → data/store/adventure_items.json
//   사용(dev 폴더에서): node tools/derive/build_adventure.mjs <이름> <모험 모듈의 자료.json>   예) avernus …/adv6.json
//   그 뒤 node tools/derive/build_books.mjs (공개할 책의 '모험' 목록), node tools/adventure_test.mjs
//   새 모험: tools/derive/adventures/<이름>.json 을 만든다. title = 책 원제(자료를 묶는 이름), ko = 보이는 이름,
//   items = { 모듈의 아이템 번호: { en, img(공개할 수 없는 그림 대신 쓸 기본 아이콘), count: [이름, 수](본문에만 적힌 횟수), spellUses: 주문마다 하루 몇 번 } }
//   저장소가 공개라 모듈 삽화(ddb-images, modules/)와 모험 본문은 넣지 않는다. 아이템 자료만.
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const [name, src] = process.argv.slice(2), OUT = 'data/store/adventure_items.json';
const conf = JSON.parse(fs.readFileSync(`tools/derive/adventures/${name}.json`, 'utf8'));
let adv = JSON.parse(fs.readFileSync(src, 'utf8')); if (!adv.items) adv = Object.values(adv)[0];
const PF = createRequire(import.meta.url)(path.resolve('cs_pf2e.js')); process.env.PF_LEGACY = '1'; for (const c of PF.CATEGORIES) PF.loadCategorySync(c);
const APP = process.env.FOUNDRY_ICONS || '/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app/public', KIND = new Set(['weapon', 'armor', 'shield', 'equipment', 'consumable', 'treasure', 'backpack', 'ammo', 'kit']), bad = [];
const slug = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function text(html) {
  let s = html.replace(/<p>\s*@UUID\[Item\.\w+\]\{효과: [^}]*\}\s*<\/p>/g, '').replace(/\s*@UUID\[Item\.\w+\]\{효과: [^}]*\}/g, '');   // Foundry 에서 끌어다 놓는 효과
  s = s.replace(/\s*\([^()]*부록 [A-Z][^()]*(?:\([^()]*\)[^()]*)*\)/g, '');                      // 모험 책의 부록을 가리키는 말
  s = s.replace(/@UUID\[(?:Item|Actor|RollTable|JournalEntry)\.[^\]]*\]\{([^}]*)\}/g, '$1');      // 모듈 안의 몬스터·표
  return PF.bakePlainMacros(PF.bakeEntityLinks(s).replace(/@UUID\[Compendium\.[^\]]*\.Actor\.[^\]]*\]\{([^}]*)\}/g, '$1'));
}
const docs = [];
for (const it of adv.items) {
  if (!KIND.has(it.type)) continue;
  const c = conf.items[it._id]; if (!c) { bad.push('목록에 없음 ' + it._id + ' ' + it.name); continue; }
  const s = JSON.parse(JSON.stringify(it.system)), desc = text(s.description.value), img = c.img || it.img, file = 'data/icons/' + img;
  if (!fs.existsSync(file)) { if (/^icons\//.test(img) && fs.existsSync(path.join(APP, img))) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.copyFileSync(path.join(APP, img), file); } else bad.push('그림 없음 ' + it.name + ' ' + img); }
  if (/@UUID|부록|undefined/.test(desc)) bad.push('남은 링크 ' + it.name + ' ' + (desc.match(/.{0,30}(@UUID|부록|undefined).{0,60}/) || [])[0]);
  Object.assign(s, { slug: name + '-' + slug(c.en), description: { value: desc }, publication: { title: conf.title, remaster: true, license: 'OGL' } });
  const rein = it.type === 'shield' && s.runes && s.runes.reinforcing;                              // 방패 강화 룬: 시트는 합친 값을 읽는다
  if (rein) { const [h, hp, hm, pm] = [[3, 44, 8, 64], [3, 52, 10, 80], [3, 64, 13, 104], [5, 80, 15, 120], [5, 84, 17, 136], [7, 108, 20, 160]][rein - 1]; s.hardness = Math.max(s.hardness, Math.min(s.hardness + h, hm)); s.hp.max = s.hp.value = Math.max(s.hp.max, Math.min(s.hp.max + hp, pm)); }
  for (const k of ['_migration', 'equipped', 'containerId', 'quantity', 'identification', 'subitems']) delete s[k];
  docs.push({ _id: it._id, img, name: c.en, name_en: c.en, name_ko: it.name, type: it.type, system: s, effects: [], _desc_ko: desc, _gm: true, ...(c.count ? { _count: c.count } : {}), ...(c.spellUses ? { _spellUses: [...new Set([...desc.matchAll(/@link\[spells\.([a-z0-9-]+)\]/g)].map(m => m[1]))].map(x => [x, c.spellUses]) } : {}) });
}
const seen = new Set(PF.whole('equipment').filter(d => !d._gm).map(d => d.system.slug));
for (const d of docs) { if (seen.has(d.system.slug)) bad.push('이름 겹침 ' + d.system.slug); seen.add(d.system.slug); }
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).filter(d => d.system.publication.title !== conf.title) : [];
if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
fs.writeFileSync(OUT, JSON.stringify([...old, ...docs]));
console.log(conf.ko, docs.length, '개, 모두', old.length + docs.length, '개', (fs.statSync(OUT).size / 1024).toFixed(0) + 'KB');
