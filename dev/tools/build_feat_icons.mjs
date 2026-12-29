// 재주 그림 표: 시스템이 똑같은 기본 그림(붉은 책)만 준 재주에, 파운드리에 원래 있는 관련 그림을 이어 준다. 그림은 손대지 않고 고르기만 한다.
//   차례: 그 재주의 효과 → 본문에 나오는 주문(한두 개일 때) → 필요한 기술(기술 재주) → 클래스 → 혈통 → 앞선 재주(헌신) → 필요한 기술
//   결과: data/feat_icons.json { icons:[경로], map:{slug:번호}, cls:{slug:[클래스 slug]} }  사용: node tools/build_feat_icons.mjs
import fs from 'node:fs'; import path from 'node:path';
const DEV = path.resolve(import.meta.dirname, '..'), OUT = DEV + '/data/icons/', DEF = 'icons/sundries/books/book-red-exclamation.webp';
const SRC = [process.env.HOME + '/Library/Application Support/FoundryVTT/Data/', '/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app/public/'];
const load = n => { const j = JSON.parse(fs.readFileSync(`${DEV}/data/store/${n}.json`, 'utf8')); return Array.isArray(j) ? j : Object.values(j); };
const SKILL = {
  acrobatics: 'icons/skills/movement/feet-winged-boots-brown.webp', arcana: 'icons/skills/trades/academics-book-study-runes.webp', athletics: 'icons/tools/hand/claws-climbing.webp', crafting: 'icons/skills/trades/smithing-anvil-silver-red.webp',
  deception: 'icons/magic/perception/mask-stone-eyes-orange.webp', diplomacy: 'icons/skills/social/diplomacy-handshake-yellow.webp', intimidation: 'icons/skills/social/intimidation-impressing.webp', medicine: 'icons/tools/cooking/mortar-herbs-yellow.webp',
  nature: 'icons/skills/trades/farming-wheat-swirl-green.webp', occultism: 'icons/skills/social/symbol-pyramid-eye.webp', performance: 'icons/skills/trades/music-notes-sound-blue.webp', religion: 'icons/environment/people/cleric-orange.webp',
  society: 'icons/skills/trades/academics-merchant-scribe.webp', stealth: 'icons/magic/perception/silhouette-stealth-shadow.webp', survival: 'icons/skills/trades/academics-astronomy-navigation-blue.webp', thievery: 'icons/skills/trades/security-lockpicking-chest-blue.webp',
  perception: 'icons/magic/perception/eye-ringed-green.webp', lore: 'icons/skills/trades/academics-study-reading-book.webp',
};
const generic = i => !i || i === DEF || /default-icons|features\/feats\/feats\.webp|icons\/actions\//.test(i);
const slugOf = d => (d.system && d.system.slug) || d._id, feats = load('feats');
const effect = new Map(load('effects').filter(e => /^(Effect|Stance): /.test(e.name) && !generic(e.img)).map(e => [e.name.replace(/^\w+: /, '').replace(/ \([^)]*\)$/, ''), e.img]));
const spell = new Map(load('spells').filter(s => !generic(s.img)).flatMap(s => [[s._id, s.img], [s.name, s.img]]));
const cls = new Map(load('classes').map(c => [slugOf(c), generic(c.img) ? null : c.img])), anc = new Map(load('ancestries').map(c => [slugOf(c), generic(c.img) ? null : c.img]));
const byName = new Map(feats.map(f => [f.name.toLowerCase(), f]));
const pre = f => (((f.system.prerequisites || {}).value) || []).map(x => x.value || '');
const skillOf = f => { const m = /\b(acrobatics|arcana|athletics|crafting|deception|diplomacy|intimidation|medicine|nature|occultism|performance|religion|society|stealth|survival|thievery|perception|lore)\b/i.exec(pre(f).join(' ')); return m && SKILL[m[1].toLowerCase()]; };
const seen = new Map(), why = {};
function find(f) {        // 그림 경로, 또는 클래스 목록(배열: 화면에서 내 클래스를 고른다)
  if (seen.has(f)) return seen.get(f); seen.set(f, null);
  const t = ((f.system.traits || {}).value) || [], done = (k, v) => { why[k] = (why[k] || 0) + 1; seen.set(f, v); return v; };
  if (!generic(f.img)) return done('원래 그림', f.img);
  if (effect.has(f.name)) return done('효과', effect.get(f.name));
  const sp = [...new Set([...String((f.system.description || {}).value || '').matchAll(/spells-srd\.Item\.([^\]]+)\]/g)].map(m => m[1]))].filter(x => spell.has(x));
  if (sp.length && sp.length < 3) return done('주문', spell.get(sp[0]));
  if (t.includes('skill') && skillOf(f)) return done('기술', skillOf(f));
  const c = t.filter(x => cls.get(x)); if (c.length && !t.includes('archetype')) return done('클래스', c.length > 1 ? c : cls.get(c[0]));
  const a = t.find(x => anc.get(x)); if (a) return done('혈통', anc.get(a));
  const d = /^(.+) Dedication$/.exec(f.name); if (d && cls.get(d[1].toLowerCase())) return done('클래스', cls.get(d[1].toLowerCase()));
  for (const p of pre(f)) for (const n of p.split(/ or |, /)) { const g = byName.get(n.trim().toLowerCase()); const v = g && g !== f && find(g); if (v) return done('앞선 재주', v); }
  if (skillOf(f)) return done('기술', skillOf(f));
  return done('기본 그림', null);
}
for (const f of feats) find(f);
// 아직 기본 그림인 헌신은, 그 헌신을 조건으로 하는 재주 가운데 가장 낮은 레벨의 그림을 쓴다. 그다음 그 갈래의 나머지 재주가 따라간다.
for (const f of feats) {
  if (seen.get(f) !== null || !generic(f.img) || !/ Dedication$/.test(f.name)) continue;
  const kid = feats.filter(k => typeof seen.get(k) === 'string' && pre(k).some(p => p.includes(f.name))).sort((a, b) => a.system.level.value - b.system.level.value || a.name.localeCompare(b.name))[0];
  if (kid) { seen.set(f, seen.get(kid)); why['헌신의 재주'] = (why['헌신의 재주'] || 0) + 1; }
}
for (const f of feats) if (seen.get(f) === null) { seen.delete(f); why['기본 그림']--; }
for (const f of feats) find(f);
const icons = [], at = new Map(), map = {}, many = {}; let copied = 0, lost = 0;
function put(img) {
  if (at.has(img)) return at.get(img); const to = OUT + decodeURIComponent(img);
  if (!fs.existsSync(to)) { const s = SRC.map(x => x + decodeURIComponent(img)).find(x => fs.existsSync(x)); if (!s) { lost++; at.set(img, -1); return -1; } fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(s, to); copied++; }
  at.set(img, icons.push(img) - 1); return icons.length - 1;
}
for (const f of feats) { const v = find(f); if (!v || !(f.img === DEF)) continue; if (Array.isArray(v)) { many[slugOf(f)] = v; v.forEach(c => put(cls.get(c))); map[slugOf(f)] = put(cls.get(v[0])); } else { const n = put(v); if (n >= 0) map[slugOf(f)] = n; } }
fs.writeFileSync(DEV + '/data/feat_icons.json', JSON.stringify({ icons, map, cls: many, own: Object.fromEntries([...cls].filter(x => x[1]).map(([k, v]) => [k, at.get(v)]).filter(x => x[1] >= 0)) }));
console.log(why, '새로 이은 재주', Object.keys(map).length, '서로 다른 그림', icons.length, '복사', copied, '없음', lost, Math.round(fs.statSync(DEV + '/data/feat_icons.json').size / 1024) + 'KB');
