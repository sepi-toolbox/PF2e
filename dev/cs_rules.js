// 규칙 찾기 엔진 — 번역본 읽어들이기(parseBook) · 색인(add) · 찾기(find). 화면은 Rules.html.
// ⚠ 룰북 본문은 저장소·사이트 파일에 두지 않는다. 소유자가 Rules.html 에서 올리면 Firestore `rulebook`(소유자만 읽기·쓰기)에 들어간다.
(function (root) {
  'use strict';
  // 한글은 띄어쓰기·가운뎃점, 영어는 대소문자·아포스트로피·악센트·하이픈 차이를 무시한다
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase()
    .replace(/['’‘`]/g, '').replace(/[-–—_/·・,.:;!?"“”()\[\]{}…]/g, ' ').replace(/\s+/g, ' ').trim();
  const tight = s => norm(s).replace(/ /g, '');
  const text = h => String(h || '').replace(/<\/?(?:strong|em|b|i|span|sup|sub|mark)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // 리마스터 전 영어 이름 → 지금 이름 (옛 이름으로 찾아도 나오게)
  const OLD_EN = { 'flat footed': 'off guard', 'magic missile': 'force barrage', 'attack of opportunity': 'reactive strike', 'burning hands': 'breathe fire', 'mage armor': 'mystic armor',
    'true strike': 'sure strike', 'produce flame': 'ignition', 'ray of frost': 'frostbite', 'acid splash': 'caustic blast', 'dimension door': 'translocate',
    'feather fall': 'gentle landing', 'invisibility sphere': 'shared invisibility', 'color spray': 'dizzying colors', 'hideous laughter': 'laughing fit', 'longstrider': 'tailwind', 'spider climb': 'gecko grip',
    'tree stride': 'natures pathway', 'globe of invulnerability': 'dispelling globe', 'cone of cold': 'howling blizzard', 'chill touch': 'void warp', 'disrupt undead': 'vitality lash',
    'dancing lights': 'light', 'mage hand': 'telekinetic hand', 'silent image': 'illusory object', 'spell level': 'spell rank', 'ability score': 'attribute', 'metamagic': 'spellshape',
    'inspire courage': 'courageous anthem', 'inspire competence': 'uplifting overture', 'inspire defense': 'rallying anthem', 'barkskin': 'oaken resilience', 'entangle': 'entangling flora', 'faerie fire': 'revealing light',
    'glitterdust': 'revealing light', 'negative energy': 'void', 'positive energy': 'vitality', 'power attack': 'vicious swing', 'gaseous form': 'vapor form', 'restoration': 'sound body', 'stoneskin': 'mountain resilience',
    'tongues': 'truespeech', 'true seeing': 'truesight', 'plane shift': 'interplanar teleport', 'neutralize poison': 'cleanse affliction', 'remove disease': 'cleanse affliction', 'remove curse': 'cleanse affliction' };

  // ── 번역본(PlayerCore.html) → 낱장 [{ch, lv, k, e, tag, h}] ──
  const KEEP = new Set(['P', 'BR', 'STRONG', 'EM', 'B', 'I', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'SUP', 'SUB', 'SPAN', 'DIV', 'HR', 'H4']);
  const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'BUTTON', 'INPUT', 'NAV', 'SVG', 'IMG', 'TEMPLATE']);
  const escH = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  // 허용한 태그만 새로 써낸다. 속성은 class 셋과 칸 합치기뿐 — 원본의 style·on* 은 옮기지 않는다
  function safe(n) {
    if (n.nodeType === 3) return escH(n.data);
    if (n.nodeType !== 1 || DROP.has(n.tagName.toUpperCase())) return '';
    const tag = n.tagName.toUpperCase(), kids = Array.from(n.childNodes).map(safe).join('');
    if (n.classList.contains('en-orig')) return '<blockquote>' + kids.replace(/<\/?blockquote>/g, '') + '</blockquote>';
    if (!KEEP.has(tag)) return kids;
    if (tag === 'BR' || tag === 'HR') return '<' + tag.toLowerCase() + '>';
    let at = ''; for (const c of ['en', 'note', 'term']) if (n.classList.contains(c)) at = ' class="' + c + '"';
    for (const a of ['colspan', 'rowspan']) if (/^\d+$/.test(n.getAttribute(a) || '')) at += ' ' + a + '="' + n.getAttribute(a) + '"';
    return '<' + tag.toLowerCase() + at + '>' + kids + '</' + tag.toLowerCase() + '>';
  }
  function parseBook(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html'), out = [];
    doc.querySelectorAll('.ch-panel > .content').forEach(box => {
      let cur = null, ch = '';
      box.childNodes.forEach(n => {
        const lv = n.nodeType === 1 && /^H[123]$/.test(n.tagName) ? +n.tagName[1] : 0;
        if (!lv) { if (cur) cur.h += safe(n); return; }
        const enEl = n.querySelector('.en'), e = enEl ? enEl.textContent.trim() : '';
        let k = '', tag = '', past = false;
        n.childNodes.forEach(c => { if (c === enEl) past = true; else if (past) tag += c.textContent; else k += c.textContent; });
        k = k.replace(/\s+/g, ' ').trim(); tag = tag.replace(/^[\s—–-]+/, '').replace(/\s+/g, ' ').trim();
        if (!k) k = e || tag;
        if (lv === 1) ch = k;
        cur = { ch, lv, k, e, tag, h: '' }; out.push(cur);
      });
    });
    out.forEach(r => { r.h = r.h.replace(/\s*\n\s*/g, '\n').replace(/(?:<hr>|\s)+$/, '').trim(); });
    return out;
  }
  // 문서 한 장은 1MiB 까지 → 묶음을 나눈다
  function pack(rows, max = 700000) {
    const enc = new TextEncoder(), parts = []; let buf = [], n = 0;
    for (const r of rows) { const s = JSON.stringify(r), b = enc.encode(s).length + 1; if (n + b > max && buf.length) { parts.push('[' + buf.join(',') + ']'); buf = []; n = 0; } buf.push(s); n += b; }
    if (buf.length) parts.push('[' + buf.join(',') + ']');
    return parts;
  }

  // ── 색인 ──
  const WEIGHT = { rules: 16, book: 12, conditions: 15, actions: 12, traits: 7, spells: 6, feats: 3, equipment: 3, monsters: 1, gm: 2 };
  function create() {
    const all = [], byKey = new Map(), byEn = new Map();
    const enKey = e => norm(e).replace(/ (str|dex|con|int|wis|cha)$/, '');
    function add(r) {   // {key, c, k, e, a:[옛이름], d:한국어 HTML, en:영어 HTML, x:덧붙여 찾을 글}
      const t = { r, ko: norm(r.k), koT: tight(r.k), en: norm(r.e), alias: (r.a || []).map(tight), ex: norm(r.x || ''), body: norm(text(r.d)), enBody: norm(text(r.en)) };
      t.bodyT = null; all.push(t); byKey.set(r.key, t);
      const k = enKey(r.e); if (k) { if (!byEn.has(k)) byEn.set(k, []); byEn.get(k).push(r); }
      return r;
    }
    const setEn = map => { for (const t of all) { const v = map[t.r.key]; if (v) { t.r.en = v; t.enBody = norm(text(v)); } } };
    const same = r => { const k = enKey(r.e); return k ? byEn.get(k).filter(x => x !== r) : []; };
    const isDup = r => r.c === 'book' && same(r).some(x => x.c !== 'book' && x.c !== 'monsters' && x.c !== 'traits' && x.c !== 'gm' && x.c !== 'rules');

    // 영어는 낱말 첫머리부터(cover 가 recover 에 걸리지 않게), 한글은 어디든
    const matcher = w => /[a-z0-9]/.test(w[0]) ? (re => s => { const m = re.exec(s); return m ? m.index + m[1].length : -1; })(new RegExp('(^|[^a-z0-9])' + esc(w))) : s => s.indexOf(w);
    function find(q, opt = {}) {
      const nq = norm(q); if (!nq) return [];
      const variants = [nq]; for (const [o, n] of Object.entries(OLD_EN)) if (nq === o) variants.push(n);
      const best = new Map();
      variants.forEach((v, vi) => {
        const vt = v.replace(/ /g, ''), words = v.split(' ').map(w => ({ w, at: matcher(w) })), whole = matcher(v);
        for (const t of all) {
          if (opt.cat && t.r.c !== opt.cat) continue;
          let s = 0;
          if (t.koT === vt || t.en === v || enKey(t.r.e) === v) s = 100;
          else if (t.alias.includes(vt)) s = 90;
          else if (t.koT.startsWith(vt) || t.en.startsWith(v)) s = 75;
          else if (whole(t.en) >= 0 || (' ' + t.ko).includes(' ' + v)) s = 62;
          else if (vt.length > 1 && t.koT.includes(vt)) s = 52;
          else if (t.alias.some(a => a.includes(vt))) s = 45;
          else {
            let title = 0, ok = true;
            for (const { w, at } of words) {
              if (at(t.ko) >= 0 || at(t.en) >= 0) title++;
              else if (!(at(t.ex) >= 0 || at(t.body) >= 0 || at(t.enBody) >= 0)) { ok = false; break; }
            }
            if (ok) { s = title === words.length ? 50 : title ? 32 : 14; if (s < 40 && words.length > 1 && (whole(t.body) >= 0 || whole(t.enBody) >= 0)) s += 10; }
            else if (/[가-힣]/.test(vt) && vt.length > 2) { if (t.bodyT === null) t.bodyT = t.body.replace(/ /g, ''); if (t.bodyT.includes(vt)) s = 12; }   // 「주문 시전」=「주문시전」
          }
          if (!s) continue;
          if (vi) s = Math.min(s, 95);
          const inTitle = s >= 45;
          if (!inTitle) { let n = 0, i = -1; const f = words[0].w; while (n < 8 && (i = t.body.indexOf(f, i + 1)) >= 0) n++; s += n; if (t.body.length > 12000) s -= 12; }   // 본문에 여러 번 나올수록 위로, 여러 항목이 뭉친 긴 장(주문 목록 등)은 아래로
          const row = { r: t.r, s: s + WEIGHT[t.r.c] * (inTitle ? 1 : .6) - Math.min(8, t.ko.length / 6), title: inTitle };
          const old = best.get(t.r.key); if (!old || old.s < row.s) best.set(t.r.key, row);
        }
      });
      let list = Array.from(best.values());
      if (!opt.cat) { const keys = new Set(list.map(x => x.r.key)); list = list.filter(x => !(isDup(x.r) && same(x.r).some(y => keys.has(y.key)))); }
      return list.sort((a, b) => b.s - a.s || (a.r.l || 0) - (b.r.l || 0) || a.r.k.localeCompare(b.r.k, 'ko'));
    }
    return { all, add, setEn, same, find, get: k => (byKey.get(k) || {}).r };
  }
  // 찾은 말 앞뒤 글
  function snippet(r, q, len = 90) {
    const words = String(q).trim().split(/\s+/).filter(Boolean);
    if (words.length) for (const src of [r.d, r.en]) {
      const s = text(src), low = s.toLowerCase();
      for (const w of [String(q).trim(), ...words]) { const m = /^[a-z0-9]/i.test(w) ? new RegExp('\\b' + esc(w), 'i').exec(s) : null, i = m ? m.index : /^[a-z0-9]/i.test(w) ? -1 : low.indexOf(w.toLowerCase()); if (i >= 0) { const a = Math.max(0, i - 28); return (a ? '…' : '') + s.slice(a, a + len) + (a + len < s.length ? '…' : ''); } }
    }
    const s = text(r.d) || text(r.en); return s.slice(0, len) + (s.length > len ? '…' : '');
  }
  const api = { norm, tight, text, parseBook, pack, create, snippet };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RulesFinder = api;
})(typeof window !== 'undefined' ? window : globalThis);
