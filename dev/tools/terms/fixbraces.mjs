// 설명문에 남은 맨 중괄호 {이름} 을 되살린다.
//  1) {이름}@link[...] 처럼 링크 바로 앞에 붙은 라벨 → 지운다(링크가 정본 이름을 보여 준다)
//  2) 영어 원문의 @UUID 대상과 이름이 맞으면 → @link[분류.slug]
//  3) 이름은 안 맞아도 남은 중괄호 수와 남은 영어 링크 수가 같으면 → 순서대로 @link
//  4) 그 밖에는 → 중괄호만 벗긴다
// 사용: node tools/terms/fixbraces.mjs [--apply] [--samples N]
import fs from 'fs';
const APPLY = process.argv.includes('--apply');
const NS = +(process.argv[process.argv.indexOf('--samples') + 1] || 8) || 8;
const CATS = ['actions', 'ancestries', 'backgrounds', 'classes', 'conditions', 'deities', 'effects', 'equipment', 'feats', 'heritages', 'spells'];
const docs = {}, byId = new Map(), byNameEn = new Map();
for (const c of CATS) {
  const text = fs.readFileSync(`data/store/${c}.json`, 'utf8');
  docs[c] = { text, arr: JSON.parse(text) };
  for (const d of docs[c].arr) {
    const slug = d.system && d.system.slug; if (!slug) continue;
    const ref = { cat: c, slug, ko: d.name_ko || '', en: d.name_en || d.name || '' };
    if (d._id) byId.set(d._id, ref);
    const k = ref.en.toLowerCase(); if (!byNameEn.has(k)) byNameEn.set(k, ref);
  }
}
const norm = s => String(s || '').replace(/\s+/g, '').replace(/[()（）·:,'’"-]/g, '').toLowerCase();
function enTargets(en) {
  const out = [];
  for (const m of String(en || '').matchAll(/@(?:UUID|Compendium)\[([^\]]+)\](?:\{([^}]*)\})?/g)) {
    const last = m[1].split('.').pop();
    const ref = byId.get(last) || byNameEn.get(last.toLowerCase()) || (m[2] && byNameEn.get(m[2].toLowerCase()));
    out.push({ ref, label: m[2] || '' });
  }
  return out;
}
// 영어 원문이 링크 없이 낱말만 쓴 경우: 번역자가 붙인 {라벨}을 정본 항목으로 (영어에 그 낱말이 있을 때만)
const ALIAS = [
  [/^신중한 발걸음$/, 'actions.step', /\bStep/], [/^숨기$/, 'actions.hide', /\bHide/], [/^은밀 이동$/, 'actions.sneak', /\bSneak/],
  [/^무장 해제 ?$/, 'actions.disarm', /\bDisarm/], [/^엎드리기$/, 'actions.drop-prone', /\bDrop Prone/], [/^밀치기$/, 'actions.shove', /\bShove/],
  [/^(잡기|그랩)$/, 'actions.grapple', /\bGrapple/], [/^비행$/, 'actions.fly', /\bFly/],
  [/^가려진$/, 'conditions.concealed', /\bconcealed/i], [/^숨겨진$/, 'conditions.hidden', /\bhidden/i], [/^느려짐$/, 'conditions.slowed', /\bslowed/i],
  [/^제어됨$/, 'conditions.controlled', /\bcontrolled/i], [/^공포( \d)?$/, 'conditions.frightened', /\bfrightened/i], [/^파멸( 상태)?( \d)?$/, 'conditions.doomed', /\bdoomed/i],
  [/^죽어감( \d)?$/, 'conditions.dying', /\bdying/i], [/^매혹된$/, 'conditions.fascinated', /\bfascinated/i], [/^발견되지 않은$/, 'conditions.undetected', /\bundetected/i],
  [/^기절( \d)?$/, 'conditions.stunned', /\bstunned/i], [/^구역질( \d)?$/, 'conditions.sickened', /\bsickened/i], [/^귀머거리( 상태)?$/, 'conditions.deafened', /\bdeafened/i],
  [/^가속$/, 'conditions.quickened', /\bquickened/i],
];
const st = { del: 0, name: 0, order: 0, alias: 0, strip: 0, docs: 0 }; const samples = { del: [], name: [], order: [], alias: [], strip: [] };
const BARE = /(?<![\]\w])\{([^{}<>@\[\]]{1,40})\}/g;
for (const c of CATS) {
  for (const d of docs[c].arr) {
    let k = d._desc_ko; if (!k || !BARE.test(k)) continue; BARE.lastIndex = 0;
    const en = d._desc_en || (d.system && d.system.description && d.system.description.value) || '';
    const tg = enTargets(en).filter(t => t.ref);
    const before = k;
    k = k.replace(/\{U000\d\}/g, '');
    // 1) 링크 바로 앞의 라벨
    k = k.replace(/(?<![\]\w])\{([^{}<>@\[\]]{1,40})\}(?=\s*@(?:link|UUID)\[)/g, (m, x) => { st.del++; if (samples.del.length < NS) samples.del.push(`${c}/${d.system.slug}: {${x}}`); return ''; });
    // 2) 이름 맞추기
    const used = new Set();
    const linked = new Set([...k.matchAll(/@link\[([a-z]+\.[a-z0-9._-]+)\]/g)].map(m => m[1]));
    const pending = [];
    k = k.replace(BARE, (m, x, off) => {
      const nx = norm(x);
      let hit = null;
      for (let i = 0; i < tg.length; i++) { const r = tg[i].ref; if (used.has(i)) continue; if ([r.ko, r.en, tg[i].label].some(n => n && norm(n) === nx)) { hit = i; break; } }
      if (hit == null) { // 정본 이름 외 표기라도 대상이 하나뿐이고 이 이름이 영어 라벨과 같은 경우 등은 3)에서
        const all = [...byNameEn.values()];
        void all;
        pending.push(x); return '\u0002' + (pending.length - 1) + '\u0003';
      }
      used.add(hit); st.name++; const r = tg[hit].ref;
      if (samples.name.length < NS) samples.name.push(`${c}/${d.system.slug}: {${x}} → @link[${r.cat}.${r.slug}] (${r.ko})`);
      return `@link[${r.cat}.${r.slug}]`;
    });
    // 3) 순서 맞추기 / 4) 벗기기
    const rest = tg.map((t, i) => i).filter(i => !used.has(i) && !linked.has(tg[i].ref.cat + '.' + tg[i].ref.slug));
    const byOrder = pending.length && rest.length === pending.length;
    k = k.replace(/\u0002(\d+)\u0003/g, (m, n) => {
      const x = pending[+n];
      if (byOrder) { const r = tg[rest[+n]].ref; st.order++; if (samples.order.length < NS * 2) samples.order.push(`${c}/${d.system.slug}: {${x}} → @link[${r.cat}.${r.slug}] (${r.ko} / ${r.en})`); return `@link[${r.cat}.${r.slug}]`; }
      const al = ALIAS.find(([re, , g]) => re.test(x.trim()) && g.test(en));
      if (al) { const num = (x.match(/(\d+)\s*$/) || [])[1]; st.alias++; if (samples.alias.length < NS * 2) samples.alias.push(`${c}/${d.system.slug}: {${x}} → @link[${al[1]}]`); return `@link[${al[1]}]` + (num ? `{${num}}` : ''); }
      st.strip++; if (samples.strip.length < NS * 2) samples.strip.push(`${c}/${d.system.slug}: {${x}}`); return x;
    });
    if (k !== before) { st.docs++; d._desc_ko = k; }
  }
}
console.log('문서', st.docs, '· 링크 앞 라벨 지움', st.del, '· 이름으로 링크', st.name, '· 순서로 링크', st.order, '· 낱말 사전으로 링크', st.alias, '· 중괄호만 벗김', st.strip);
for (const key of ['del', 'name', 'order', 'alias', 'strip']) { console.log('■', key); for (const s of samples[key]) console.log('   ', s); }
if (APPLY) {
  for (const c of CATS) {
    const { text, arr } = docs[c];
    const out = text.endsWith(']') && !text.includes('\n') ? JSON.stringify(arr) : JSON.stringify(arr, null, 1) + (text.endsWith('\n') ? '\n' : '');
    if (out !== text) { fs.writeFileSync(`data/store/${c}.json`, out); console.log('썼음:', c); }
  }
}
