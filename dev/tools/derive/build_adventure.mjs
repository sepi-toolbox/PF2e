// 모험 아이템(마스터만 줄 수 있는 것) → data/store/adventure_items.json
//   사용(dev 폴더에서): node tools/derive/build_adventure.mjs <이름> <모험 모듈의 자료.json>   예) avernus …/adv6.json
//   그 뒤 node tools/derive/build_books.mjs (공개할 책의 '모험' 목록), node tools/adventure_test.mjs
//   새 모험: tools/derive/adventures/<이름>.json 을 만든다. title = 책 원제(자료를 묶는 이름), ko = 보이는 이름,
//   items = { 모듈의 아이템 번호: { en, see(이름이 정체를 드러낼 때 대신 보일 영문 이름. 한국어 이름은 모듈의 미감정 이름과 진짜 이름을 쓴다), img(공개할 수 없는 그림 대신 쓸 기본 아이콘), count: [이름, 수](본문에만 적힌 횟수), spellUses: 주문마다 하루 몇 번, rune: 무기나 갑옷에 새기는 룬이면 그 효과, lore: 배경이 주는 지식의 영문 이름 } }
//   감정: 모듈에서 미감정인 아이템(system.identification)은 문서를 둘 만든다. 감정 전 문서는 미감정 이름, 설명, 그림이고 값, 레벨, 희귀도, 시스템이 가리는 특성이 없다. 투자 아이템이면 효과도 없다(Foundry 와 같다)
//         감정한 문서는 식별값 끝이 -known 이고 _known 에 감정 전 식별값이 있다. own: 물건이 스스로 쓰는 활성화(횟수 단추를 만들지 않는다)
//   저장소가 공개라 모듈 삽화(ddb-images, modules/)와 모험 본문은 넣지 않는다. 아이템 자료만.
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const [name, src] = process.argv.slice(2), OUT = 'data/store/adventure_items.json';
const conf = JSON.parse(fs.readFileSync(`tools/derive/adventures/${name}.json`, 'utf8'));
const MYST = new Set(JSON.parse(fs.readFileSync('tools/derive/mystified_traits.json', 'utf8')).traits);
let adv = JSON.parse(fs.readFileSync(src, 'utf8')); if (!adv.items) adv = Object.values(adv)[0];
const PF = createRequire(import.meta.url)(path.resolve('cs_pf2e.js')); process.env.PF_LEGACY = '1'; for (const c of PF.CATEGORIES) PF.loadCategorySync(c);
const APP = process.env.FOUNDRY_ICONS || '/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app/public', CAT = { background: 'backgrounds' }, KIND = new Set(['background', 'weapon', 'armor', 'shield', 'equipment', 'consumable', 'treasure', 'backpack', 'ammo', 'kit']), bad = [];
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
  const un = (it.system.identification || {}).status === 'unidentified' ? it.system.identification.unidentified : null; if (!!un !== !!c.see) bad.push('미감정 이름과 영문 이름(see)이 짝이 안 맞음 ' + it.name);
  Object.assign(s, { slug: name + '-' + slug(c.en), description: { value: desc }, publication: { title: conf.title, remaster: true, license: 'OGL' } });
  for (const k of ['_migration', 'equipped', 'containerId', 'quantity', 'identification', 'subitems']) delete s[k];
  if (c.rune) s.rules = (s.rules || []).filter(r => !(r.key === 'ChoiceSet' && (r.choices || {}).ownedItems) && !/rulesSelections/.test(JSON.stringify(r)));   // Foundry 에서 붙일 무기를 고르는 규칙. 여기서는 무기에 바로 새긴다
  const cat = CAT[it.type], more = cat ? { _cat: cat } : {};   // _cat 이 없으면 equipment
  if (it.type === 'background') {        // 다른 배경과 같은 칸을 채운다: 능력치 증강, 지식의 영문 이름, 주는 재주의 영문 이름
    const b = Object.values(s.boosts || {}).map(x => x.value || []);
    Object.assign(more, { boost_fixed: b.filter(v => v.length === 1).flat(), boost_free: b.filter(v => v.length >= 6).length, boost_choice: b.filter(v => v.length > 1 && v.length < 6).flat(), boost_flaws: [] });
    if ((s.trainedSkills.lore || []).length !== (c.lore || []).length) bad.push('지식의 영문 이름(lore)이 필요함 ' + it.name); s.trainedSkills.lore = c.lore || [];
    const feats = []; for (const f of Object.values(s.items || {})) { const d = PF.getByUuid(f.uuid); if (d) { f.name = d.name_en; feats.push(d.system.slug); } else bad.push('재주를 못 찾음 ' + it.name + ' ' + f.name); }
    // 효과 줄: effects_db.js 와 같은 모양
    more._effects_rows = [...s.trainedSkills.value.map(x => ({ type: 'skill_trained', target: x })), ...s.trainedSkills.lore.map(x => ({ type: 'grant_lore', target: x.replace(/\s*Lore$/, '') })), ...feats.map(x => ({ type: 'grant_feat', target: x }))];
  }
  const uses = t => c.spellUses ? { _spellUses: [...new Set([...t.matchAll(/@link\[spells\.([a-z0-9-]+)\]/g)].map(m => m[1]))].map(x => [x, c.spellUses]) } : {};
  const doc = { _id: it._id, img, name: c.en, name_en: c.en, name_ko: it.name, type: it.type, system: s, effects: [], _desc_ko: desc, _gm: true, ...more, ...(c.rune ? { _rune: c.rune } : {}), ...(c.count ? { _count: c.count } : {}), ...(c.own ? { _own: c.own } : {}), ...uses(desc) };
  if (!un) { docs.push(doc); continue; }
  const t = text(un.data.description.value), sys = JSON.parse(JSON.stringify(s)); if (/@UUID|부록|undefined/.test(t)) bad.push('남은 링크(미감정 글) ' + un.name);
  Object.assign(sys, { description: { value: t }, price: { value: {} }, level: { value: 0 } }); sys.traits.value = sys.traits.value.filter(x => !MYST.has(x)); sys.traits.rarity = 'common'; if (s.traits.value.includes('invested')) sys.rules = [];
  docs.push({ ...doc, name: c.see, name_en: c.see, name_ko: un.name, system: sys, _desc_ko: t, ...uses(t), _true: it.name, _true_en: c.en });
  docs.push({ ...doc, _id: it._id + '-known', system: { ...s, slug: s.slug + '-known' }, _known: s.slug });
}
const seen = new Set(PF.whole('equipment').filter(d => !d._gm).map(d => d.system.slug));
for (const x of new Set(Object.values(CAT))) for (const d of PF.whole(x)) if (!d._gm) seen.add(d.system.slug);
for (const d of docs) { if (seen.has(d.system.slug)) bad.push('이름 겹침 ' + d.system.slug); seen.add(d.system.slug); }
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).filter(d => d.system.publication.title !== conf.title) : [];
if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
fs.writeFileSync(OUT, JSON.stringify([...old, ...docs]));
const cnt = l => l.filter(d => !d._known).length; console.log(conf.ko, cnt(docs), '개(감정한 글', docs.length - cnt(docs), '개), 모두', cnt([...old, ...docs]), '개', (fs.statSync(OUT).size / 1024).toFixed(0) + 'KB');
