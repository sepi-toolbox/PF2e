// 저장소(data/store)에 빠진 6권 항목 찾기 — Foundry PF2e 팩과 _id 로 맞대어 본다.
//   왜 필요한가: 저장소는 slug 하나에 문서 하나를 둔다. Foundry에는 이름이 같은 재주와 클래스 특성이 따로 있는 경우가 있어서
//   (일반 재주 「방패 막기」 ↔ 클래스 특성 「방패 막기」), 저장소를 처음 만들 때 한쪽이 덮여 사라졌다. 번역도 남은 쪽에 잘못 얹혔다.
// 사용:
//   node store_gap.cjs <Foundry 팩 폴더(systems/pf2e/packs 의 복사본)>          빠진 것만 나열
//   node store_gap.cjs <팩 폴더> --add                                            빠진 재주를 저장소에 넣고, 잘못 얹힌 번역을 바로잡는다
//     넣을 때의 slug·번역은 store_gap_ko.json 에 적는다. 새 재주의 slug 는 "<원래 slug>-feat", 원래 slug 는 system.fvttSlug 에 남긴다
//     (계산 코어가 조건 옵션 feat:<원래 slug> 를 함께 내고, 선행조건 판정도 같은 재주로 본다).
//   팩은 LevelDB 라서 Foundry 가 켜져 있으면 열 수 없다. 꺼진 복사본을 다른 곳에 복사해 그 폴더를 준다.
const path = require('path'), fs = require('fs');
const LIBS = process.env.NODE_LIBS || path.join(process.env.HOME, 'dungeonforge');
const { ClassicLevel } = require(path.join(LIBS, 'node_modules/classic-level'));
const DEV = path.resolve(__dirname, '../..'), STORE = path.join(DEV, 'data/store');
const B = /^Pathfinder (Player Core|Player Core 2|GM Core|Monster Core|Monster Core 2|NPC Core)$/;
const PACKS = process.argv[2]; if (!PACKS || PACKS.startsWith('--')) { console.error('팩 폴더를 주세요'); process.exit(2); }
const ADD = process.argv.includes('--add');
const KO = JSON.parse(fs.readFileSync(path.join(__dirname, 'store_gap_ko.json'), 'utf8'));
(async () => {
  const missing = [];
  for (const [pack, store] of [['feats', 'feats'], ['class-features', 'feats'], ['ancestry-features', 'feats'], ['heritages', 'heritages'], ['spells', 'spells'], ['actions', 'actions'], ['ancestries', 'ancestries'], ['backgrounds', 'backgrounds'], ['classes', 'classes'], ['deities', 'deities'], ['equipment', 'equipment']]) {
    if (!fs.existsSync(path.join(PACKS, pack))) { console.log(pack.padEnd(18), '팩 없음(건너뜀)'); continue; }
    const have = JSON.parse(fs.readFileSync(path.join(STORE, store + '.json'), 'utf8')); const ids = new Set(have.map(x => x._id)), slugs = new Map(have.map(x => [x.system && x.system.slug, x]));
    const db = new ClassicLevel(path.join(PACKS, pack), { valueEncoding: 'json' }); let n = 0; const miss = [];
    for await (const [k, v] of db.iterator()) { if (!k.startsWith('!items!')) continue; if (!B.test(((v.system || {}).publication || {}).title || '')) continue; n++; if (!ids.has(v._id)) { miss.push(v); missing.push({ pack, store, doc: v, twin: slugs.get(v.system.slug) || null }); } }
    await db.close();
    console.log(pack.padEnd(18), '6권', String(n).padStart(5), '· 저장소에 없음', miss.length);
    for (const v of miss) { const t = slugs.get(v.system.slug); console.log('    ' + v.name, '[' + (v.system.category || v.type) + ' ' + ((v.system.level || {}).value ?? '') + ']', v._id, t ? '← 같은 slug: ' + (t.system.category || t.type) : ''); }
  }
  if (!ADD) return;
  const featsPath = path.join(STORE, 'feats.json'); const feats = JSON.parse(fs.readFileSync(featsPath, 'utf8')); const actions = JSON.parse(fs.readFileSync(path.join(STORE, 'actions.json'), 'utf8'));
  let added = 0, fixed = 0;
  for (const m of missing) {
    if (m.store !== 'feats') { console.log('  (재주가 아닌 것은 손으로 살핀다)', m.doc.name); continue; }
    const k = KO.feats[m.doc._id]; if (!k) { console.log('  번역 없음 → 넣지 않음:', m.doc.name, m.doc._id); continue; }
    if (feats.some(x => x.system.slug === k.slug)) { console.log('  slug 가 이미 있음 → 넣지 않음:', k.slug); continue; }
    const v = m.doc, sys = Object.assign({}, v.system, { slug: k.slug, fvttSlug: v.system.slug });
    let ko = k.desc_ko; if (!ko && k.desc_from_action) { const a = actions.find(x => x.system.slug === k.desc_from_action); ko = a && a._desc_ko; }
    if (!ko) { console.log('  설명 번역 없음 → 넣지 않음:', v.name); continue; }
    feats.push({ _id: v._id, img: v.img, name: v.name, system: sys, type: v.type, effects: v.effects || [], _pack: 'feats', name_en: v.name, name_ko: k.name_ko, _desc_en: v.system.description.value, _desc_ko: ko });
    added++; console.log('  + ' + k.slug, '(' + k.name_ko + ')');
  }
  for (const slug in KO.twins) { const d = feats.find(x => x.system.slug === slug); if (!d) continue; if (d._desc_ko !== KO.twins[slug]) { d._desc_ko = KO.twins[slug]; fixed++; console.log('  ~ ' + slug, '번역 바로잡음'); } }
  if (added || fixed) fs.writeFileSync(featsPath, JSON.stringify(feats));
  console.log('넣음', added, '· 번역 바로잡음', fixed);
})();
