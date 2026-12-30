// 가진 아이템의 충전·하루 횟수, 그리고 아이템 아래에 붙여 보여 주는 룬과 담긴 주문.
// 횟수는 아이템 설명의 "빈도" 문구에서 읽고, 쓴 만큼을 e._used 에 적는다. 직접 담은 주문은 e._spells = [{id, name, rank}].
// ref: 물건을 가리키는 말. 'e3' = 소지품 3번, 'c0.2' = 첫 수납함의 셋째 물건.
const GearUses = (() => {
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const NUM = {한:1,두:2,세:3,네:4,다섯:5,여섯:6}, NTH = ['첫','두','세','네','다섯','여섯','일곱','여덟','아홉','열'];
  const PERIOD = {하루:'하루',일주일:'1주','한 달':'1개월'};
  const words = t => (t || '').trim().split(/\s+/);

  // 빈도 줄 없이 문장으로만 횟수를 적은 아이템. 본문을 하나씩 읽고 적었다.
  const PLAIN = [
    [1,'하루',words(`wondrous-figurine-bismuth-leopards tears-of-the-last-azlanti warcallers-chime-of-dread aeon-stone-agate-ellipsoid aeon-stone-repairing
      sparkblade fossil-fragment-amber-mosquito wondrous-figurine-candy-constrictor enkindled-quintessence aeon-stone-mottled-ellipsoid compound-eyes
      conductors-instrument aeon-stone-black-pearl aeon-stone-nourishing suit-of-armoire wayfinder-of-rescue aeon-stone-polished-pebble
      thurible-of-revelation-moderate thurible-of-revelation-greater wondrous-figurine-golden-lions wondrous-figurine-jade-serpent
      wondrous-figurine-rubber-bear wondrous-figurine-ruby-hippopotamus pyrite-rat warcallers-chime-of-blasting stalwarts-ring
      aeon-stone-clear-quartz-octagon fossil-fragment-petrified-wood aeon-stone-cymophane-cabochon aeon-stone-delaying fossil-fragment-deinonychus-claw
      fossil-fragment-triceratops-frill witch-token staring-skull fossil-fragment-tyrannosaur-tooth aeon-stone-gold-nodule warcallers-chime-of-destruction
      aeon-stone-envisioning aeon-stone-formulating wondrous-figurine-stuffed-fox nosoi-charm-greater devils-luck`)],
    [2,'하루',['horrid-figurine']], [5,'하루',['warcallers-chime-of-refuge']],
    [1,'1주',words('warcallers-chime-of-resistance wondrous-figurine-onyx-dog wondrous-figurine-obsidian-steed warcallers-chime-of-restoration fossil-fragment-eurypterid-paddle')],
    [1,'1개월',['immaculate-instrument']], [4,'1개월',words('wondrous-figurine-marble-elephant fossil-fragment-brontosaurus-phalange')],
  ];
  // 주문마다 따로 세는 아이템: [주문, 하루 횟수]
  const BY_SPELL = {
    'skarjas-heartstone': [['shadow-blast',2],['spirit-blast',1]], heartstone: [['shadow-blast',2]],
    'holy-prayer-beads': [['bless',1],['heal',1]], 'holy-prayer-beads-greater': [['bless',1],['divine-wrath',1],['heal',1],['cleanse-affliction',1]],
    'taljjaes-mask-the-hermit': [['spirit-blast',1],['flame-strike',1]], 'taljjaes-mask-the-grandmother': [['heal',1],['breath-of-life',1]],
    'taljjaes-mask-the-wanderer': [['air-walk',1],['unfettered-movement',1]],
  };
  const NAMED = {'knapsack-of-halflingkind-greater': ['넷째 칸','다섯째 칸']};
  // 저마다 충전을 지닌 아이템. 휴식으로 차지 않는다. up = 0에서 시작해 쌓는 것
  const OWN = {'hallajin-key':[10],'mindrender-baton':[10],'sorshens-sinuous-guisarme':[10],'tacticians-helm':[2,1],'jian-of-lifes-duality':[3,1],'conflagration-club':[10,1]};
  const STAFF_TOO = {'horn-of-rust':'horn-of-rust','bountys-light':'staff-of-fire-greater'};   // 지팡이 특성이 없거나 다른 지팡이의 목록을 쓰는 것
  // 주문 이름에 링크가 없는 완드
  const WAND_SPELL = [['chromatic-burst','chromatic-armor'],['splintered-sorrows','splinter-volley'],['choking-mist','cinder-swarm'],['spiritual-warfare','spiritual-weapon'],
    ['clinging-rime','frigid-flurry'],['shattering-images','mirror-image'],['refracting-rays','chromatic-ray'],['dumbfounding-doom','impending-doom']];
  const PURIFY = ['cleanse-affliction','clear-mind','sound-body'];

  const builtSeen = new Map();
  const spellName = id => getSpell(id)?.name_ko || PF2eData.closed?.('spells',id)?.name_ko || '';   // 닫힌 책의 주문도 이름은 보인다
  const at = ref => {
    if (typeof ref !== 'string') return null;
    if (ref[0] === 'r') { const r = builtSeen.get(ref.slice(1)); return r ? {name:r.name_ko,_isRune:true,_data:r} : null; }   // 완성품에 새겨진 룬: 설명만 본다
    const [a,b] = ref.slice(1).split('.').map(Number);
    return (ref[0] === 'e' ? state.equip?.[a] : state.containers?.[a]?.items?.[b]) || null;
  };
  function docOf(e) {
    const id = e?._data ? e._data.id : e?.name && PF2eEquip.getEquipLegacy(e.name)?.id;   // 옛 저장본은 이름뿐일 수 있다
    return (id && (PF2eData.get('equipment',id) || PF2eData.closed?.('equipment',id))) || null;
  }
  const slugOf = (e,doc) => doc?.system?.slug || e?._data?.id || '';
  const traitsOf = doc => doc?.system?.traits?.value || [];

  // ── 빈 지팡이: 기본 지팡이에 담을 주문을 직접 고른다 ──
  const BLANK = 'blank-staff';
  function blankStaff() {
    const base = PF2eEquip.getEquipLegacy('staff');
    if (!base) return null;
    return {...base, name_ko:'빈 지팡이', blank:BLANK, price:'—', traits:['마법','지팡이',...(base.traits || [])],
      desc:'<p>담을 주문을 직접 골라 만드는 지팡이입니다. 획득하면 주문을 고르는 창이 열리고, 그 뒤로는 지팡이 아래의 ‘주문 추가’로 하나씩 더 담습니다.</p><p>무기로서는 보통 지팡이와 같습니다.</p>'};
  }
  const isBlank = e => e?._data?.blank === BLANK;

  // ── 횟수 ──
  function highestSlot() {
    let top = 0;
    const scan = slots => { for (const [r,n] of Object.entries(slots || {})) if (Number(n?.max ?? n) > 0) top = Math.max(top,Number(r) || 0); };
    const casting = (typeof _core === 'function' && _core()?.casting) || null;
    if (casting) casting.forEach(c => { if (c.source === 'class' || c.source === 'archetype') scan(c.slots); });
    else scan(state.spellSlots);
    return top;
  }
  const parsed = new Map();
  function frequencies(doc) {        // 설명에서 읽은 횟수: [{key,label,max,period,over}]
    const slug = doc.system?.slug || '', html = doc._desc_ko || '';
    const hit = parsed.get(slug);
    if (hit?.html === html) return hit.out;
    const out = [], parts = html.split(/(?=<strong>활성화)/);
    parts.forEach((part,i) => {
      const name = part.match(/^<strong>활성화\s*[—–-]\s*([^<]+)<\/strong>/)?.[1].trim();
      if (doc._own?.includes(name)) return;     // 물건이 스스로 쓰는 것. 소유자가 세지 않는다
      const nth = parts[0].startsWith('<strong>활성화') ? i : i - 1;
      for (const m of part.matchAll(/<strong>빈도<\/strong>\s*([\s\S]*?)(?=<\/p>|<br|;|<strong>|$)/g)) {
        const text = m[1].replace(/<[^>]+>/g,'').trim(), each = text.match(/^(주문|구슬)마다/);
        if (each) {
          const rest = part.slice(m.index);
          if (each[1] === '주문') {
            for (const id of new Set([...rest.matchAll(/@link\[spells\.([a-z0-9-]+)\]/g)].map(x => x[1]))) out.push({key:'s-'+id,spell:id,max:1,period:'하루'});
          } else for (const x of rest.matchAll(/두 구슬은 (\d+)랭크/g)) out.push({key:'b'+x[1],label:x[1]+'랭크 구슬',max:2,period:'하루'});
          continue;
        }
        const f = text.match(/^(하루|일주일|한 달|\d+시간|\d+분|\d+년)에 (한|두|세|네|다섯|여섯) 번/);
        if (!f || f[1] === '1분') continue;     // 라운드·턴·1분마다 돌아오는 것은 세지 않는다
        out.push({key:'f'+out.length,name:name || (nth >= 0 ? NTH[nth]+' 번째 활성화' : ''),max:NUM[f[2]],period:PERIOD[f[1]] || f[1],over:text.includes('과충전')});
      }
    });
    parsed.set(slug,{html,out});
    return out;
  }
  // 이 물건에서 셀 것. left = 남은 수(up은 쌓인 수)
  function tracks(e) {
    if (!e) return [];
    const doc = docOf(e), slug = slugOf(e,doc), traits = traitsOf(doc), list = [];
    const wand = traits.includes('wand'), qty = Math.max(1,Number(e.qty) || 1);
    if (isBlank(e) || traits.includes('staff') || STAFF_TOO[slug]) {
      const max = highestSlot();
      if (max) list.push({key:'c',label:'충전',max,count:true,daily:true});
    }
    const own = OWN[slug] || (slug.startsWith('bravery-baldric') ? [2,1] : null);
    if (doc?._count) list.push({key:'q',label:doc._count[0],max:doc._count[1]*qty,count:true});   // 모험 아이템은 자료에 적혀 있다
    if (own) list.push({key:'q',label:'충전',max:own[0],count:true,up:!!own[1]});
    if (doc && (doc.type !== 'consumable' || wand)) {
      const extra = [];
      for (const [max,period,slugs] of PLAIN) if (slugs.includes(slug)) extra.push({key:'p',max,period});
      for (const [id,max] of doc._spellUses || BY_SPELL[slug] || []) extra.push({key:'s-'+id,spell:id,max,period:'하루'});
      for (const [i,name] of (NAMED[slug] || []).entries()) extra.push({key:'n'+i,name,label:name,max:1,period:'하루'});
      const all = [...frequencies(doc),...extra];
      for (const t of all) {
        const per = t.period + ' ' + t.max + '회', one = all.length === 1;
        const label = t.label || (t.spell ? spellName(t.spell) || t.spell : one || !t.name ? per : t.name);
        list.push({key:t.key,label,title:per,max:t.max*qty,count:t.max*qty > 1,daily:t.period === '하루'});
        if (t.over) list.push({key:t.key+'o',label:'과충전',title:'오늘 과충전했는지 표시',max:qty,count:qty > 1,daily:true,over:true});
      }
    }
    for (const t of list) {
      const used = Math.min(t.max,Math.max(0,Number(e._used?.[t.key]) || 0));
      t.left = t.up ? used : t.max - used;
    }
    return list;
  }
  function bar(ref) {                // 설명 맨 위의 단추. 주문 설명의 굴림 단추와 같은 모양
    const list = ref?.[0] === 'r' ? [] : tracks(at(ref));
    if (!list.length) return '';
    return `<div class="use-bar" data-use-bar="${ref}">${list.map(t => `<button type="button" class="use-btn${t.left ? '' : ' off'}" data-use="${t.key}"
      aria-label="${esc(t.label)}, 남은 수 ${t.left}/${t.max}"${t.title ? ` title="${esc(t.title)}"` : ''} onclick="event.stopPropagation();GearUses.tap('${ref}','${t.key}')">${esc(t.label)}${t.count ? ` ${t.left}/${t.max}` : ''}</button>`).join('')}</div>`;
  }
  function tagText(e) {              // 소지품 줄에 적는 남은 수
    const list = tracks(e).filter(t => !t.over), charge = list.filter(t => t.key === 'c' || t.key === 'q'), rest = list.filter(t => !charge.includes(t));
    const sum = (a,k) => a.reduce((n,t) => n + t[k],0);
    return [...charge.map(t => `${t.label} ${t.left}/${t.max}`),rest.length ? `남은 횟수 ${sum(rest,'left')}/${sum(rest,'max')}` : ''].filter(Boolean).join(', ');
  }
  const tag = (e,ref) => { const t = tagText(e); return t ? `<span class="equip-tag" data-use-tag="${ref}">${t}</span>` : ''; };
  function redraw(ref) {
    for (const n of document.querySelectorAll(`[data-use-bar="${ref}"]`)) {
      const key = n.contains(document.activeElement) ? document.activeElement.dataset.use : null, box = document.createElement('div');
      box.innerHTML = bar(ref);
      const fresh = box.firstElementChild;
      if (!fresh) { n.remove(); continue; }
      n.replaceWith(fresh);
      if (key) fresh.querySelector(`[data-use="${key}"]`)?.focus({preventScroll:true});
    }
    for (const n of document.querySelectorAll(`[data-use-tag="${ref}"]`)) n.textContent = tagText(at(ref));
  }
  function tap(ref,key) {            // 누를 때마다 하나 쓴다. 다 쓴 뒤 누르면 처음으로 돌아간다
    const e = at(ref), t = tracks(e).find(x => x.key === key);
    if (!t) return;
    const used = t.up ? t.left : t.max - t.left;
    e._used = {...e._used,[key]:used >= t.max ? 0 : used + 1};
    redraw(ref);
    save();
  }
  function rest() {                  // 매일 준비: 지팡이 충전과 하루 횟수만 되돌린다
    for (const e of [...(state.equip || []),...(state.containers || []).flatMap(c => c.items || [])]) {
      if (!e?._used) continue;
      for (const t of tracks(e)) if (t.daily && e._used[t.key]) e._used[t.key] = 0;
    }
  }

  // ── 담긴 주문 ──
  const rankIn = (doc,html) => { const m = (doc.name_en || doc.name || '').match(/(\d+)(?:st|nd|rd|th)[- ]?rank|rank (\d+)/i); return m ? Number(m[1] || m[2]) : Number(html?.match(/(\d+)랭크/)?.[1]) || 0; };
  function staffList(html) {
    const by = new Map();
    const inList = [...html.matchAll(/<li>\s*(?:<p>)?\s*<strong>\s*(캔트립|\d+랭크)[^<]*<\/strong>([\s\S]*?)<\/li>/g)];
    for (const [,head,body] of inList.length ? inList : html.matchAll(/<strong>\s*(캔트립|\d+랭크)[^<]*<\/strong>([\s\S]*?)(?=<strong>|<\/p>|<br|$)/g)) {
      const rank = parseInt(head) || 0;
      for (const piece of body.split(/,(?![^(]*\))/)) {
        const link = piece.match(/@link\[spells\.([a-z0-9-]+)\](?:\{([^}]*)\})?/);
        const note = piece.replace(/@link\[[^\]]*\](?:\{[^}]*\})?/g,'').replace(/<[^>]+>/g,'').replace(/^[\s:]+|\s+$/g,'');
        const plain = note.replace(/\s*\(.*$/,'').trim();
        const sp = link ? getSpell(link[1]) : plain && getSpell(plain);
        const name = sp?.name_ko || (link && spellName(link[1])) || link?.[2] || plain;
        if (!name) continue;
        const extra = note.match(/\([^)]*\)/)?.[0] || '', key = name + extra;
        const row = by.get(key) || by.set(key,{id:sp?.id,name:name + (extra ? ' ' + extra : ''),ranks:[]}).get(key);
        if (!row.ranks.includes(rank)) row.ranks.push(rank);
      }
    }
    return [...by.values()];
  }
  // {list, pick, rank, only}: pick = 직접 고르는 물건('one' 하나, 'many' 여럿)
  function spells(e) {
    if (!e || e._isRune) return null;
    const mine = (e._spells || []).map((s,i) => ({id:s.id,name:getSpell(s.id)?.name_ko || s.name,ranks:[s.rank],index:i}));
    if (isBlank(e)) return {pick:'many',rank:10,list:mine.sort((a,b) => a.ranks[0] - b.ranks[0] || a.index - b.index)};
    const doc = docOf(e);
    if (!doc) return null;
    const slug = slugOf(e,doc), html = doc._desc_ko || '', traits = traitsOf(doc);
    if (traits.includes('staff') || STAFF_TOO[slug]) {
      const from = STAFF_TOO[slug] && STAFF_TOO[slug] !== slug ? PF2eData.get('equipment',STAFF_TOO[slug])?._desc_ko || '' : html;
      return {list:staffList(from)};
    }
    if (/^scroll-of-\d/.test(slug)) return {pick:'one',rank:rankIn(doc),list:mine.slice(0,1)};
    if (!traits.includes('wand') || slug === 'wand-cane') return null;
    const effect = html.match(/<strong>효과<\/strong>([\s\S]*?)<\/p>/)?.[1] || '';
    const id = WAND_SPELL.find(([w]) => slug.includes(w))?.[1] || effect.match(/@link\[spells\.([a-z0-9-]+)\]/)?.[1];
    const purify = slug.startsWith('wand-of-purification');
    if (id && !purify) {
      const sp = getSpell(id), need = html.match(/제작 요구 사항<\/strong>([\s\S]*?)<\/p>/)?.[1];
      return {list:[{id:sp?.id,name:spellName(id) || id,ranks:[rankIn(doc,need) || sp?.rank || 1]}]};
    }
    const rank = rankIn(doc);
    return rank ? {pick:'one',rank,only:purify ? PURIFY : null,list:mine.slice(0,1)} : null;
  }
  const rankText = r => { const n = r.filter(Boolean); return [r.includes(0) ? '캔트립' : '',n.length ? n.join(', ') + '랭크' : ''].filter(Boolean).join(', '); };
  function line(icon,name,right,fn,cls='') {
    const inner = `${icon || '<span class="sub-ph"></span>'}<span class="sub-n${cls}">${esc(name)}</span><span class="sub-m">${right}</span>`;
    return fn ? `<button type="button" class="sub-r" onclick="event.stopPropagation();${fn}">${inner}</button>` : `<div class="sub-r">${inner}</div>`;
  }
  const runeOrder = d => ['potency','striking','resilient','boss','spikes'].indexOf(d?.runeType) >>> 0;   // 기본 룬 먼저
  // 아이템 아래에 한 단 들여 붙이는 줄: 새긴 룬, 담긴 주문
  function below(e,ref) {
    const rows = [];
    const built = (e,cut=[]) => { for (const r of _builtRunes(e)) if (!cut.includes(r.runeType)) { builtSeen.set(r.id,r); rows.push(line(iconImg('equipment',r),r.name_ko,r.level > 0 && ref[0] !== 'c' ? r.level + '레벨' : '',`showInfo('gear','${r.name_ko}','r${r.id}')`)); } };
    if (ref[0] === 'c') built(e);
    if (ref[0] === 'e' && ['weapon','armor','shield'].includes(e._type)) {
      const at = Number(ref.slice(1)), mine = _getAttachedRuneIndices(at).sort((a,b) => runeOrder(state.equip[a]._runeData) - runeOrder(state.equip[b]._runeData) || a - b);
      const row = (r,name,arg) => rows.push(line(iconImg('equipment',r),name || '룬',(r._data?.level ?? r.level) > 0 ? (r._data?.level ?? r.level) + '레벨' : '',`GearUses.rune('${ref}',${arg})`));
      const cut = _numberRunes(at).map(r => r.runeType);
      built(e,cut);
      for (const r of _numberRunes(at)) row(r,r.name_ko,`'${r.runeType}'`);
      for (const i of mine) row(state.equip[i],state.equip[i].name,i);
      if (!traitsOf(docOf(e)).includes('bomb')) rows.push(line(PFUI.icon('plus'),'룬 추가','',`GearUses.rune('${ref}')`,' add'));
    }
    if (ref[0] === 'c' && ['weapon','armor','shield'].includes(e._type)) {   // 장비 탭에는 레벨을 적지 않는다
      const runes = e._runes || [];
      for (const i of runes.map((_,i) => i).sort((a,b) => runeOrder(runes[a]._runeData) - runeOrder(runes[b]._runeData) || a - b)) rows.push(line(iconImg('equipment',runes[i]),runes[i].name,'',`GearUses.rune('${ref}',${i})`));
      if (!traitsOf(docOf(e)).includes('bomb')) rows.push(line(PFUI.icon('plus'),'룬 추가','',`GearUses.rune('${ref}')`,' add'));
    }
    const s = spells(e);
    if (s) {
      for (const x of s.list) {
        const sp = x.id && getSpell(x.id);
        const fn = s.pick ? `GearUses.choose('${ref}',${x.index})` : sp ? `showInfo('spell','${sp.id}')` : '';
        rows.push(line(sp ? iconImg('spell',sp) : '',x.name,rankText(x.ranks),fn));
      }
      if (s.pick === 'many' || s.pick && !s.list.length) rows.push(line(PFUI.icon('plus'),s.pick === 'many' ? '주문 추가' : '주문 고르기','',`GearUses.choose('${ref}')`,' add'));
    }
    return rows.length ? `<div class="sub-l">${rows.join('')}</div>` : '';
  }
  // 룬 고르기. which: 새긴 룬의 자리, 수치만 있는 룬의 종류, 없으면 새로 추가
  function rune(ref,which) {
    const i = Number(ref.slice(1)), e = at(ref), bag = ref[0] === 'c';
    if (!e) return;
    if (typeof which === 'string') {
      _keepNumberRunes(i);
      which = _getAttachedRuneIndices(i).find(k => state.equip[k]._runeData.runeType === which);
    }
    const idOf = r => r._data?.id || getRuneCatalog().find(c => c.name_ko === r.name)?.id;
    const cur = which == null ? null : (bag ? e._runes : state.equip)[which];
    DesktopGear.pickRune({title:e.name + ', ' + (cur ? '룬 바꾸기' : '룬 추가'),attach:e._type,current:cur && idOf(cur),own:cur && {...cur._data,...cur._runeData},
      taken:(bag ? e._runes || [] : _getAttachedRunes(i)).map(idOf),done:r => bag ? engraveStowedRune(e,r,which ?? null) : engraveRune(i,r,which ?? null)});
  }
  function repaint() { renderEquip(); renderContainers(); renderWeapons(); }
  function choose(ref,index) {
    const e = at(ref), s = spells(e);
    if (!s?.pick) return;
    const cur = e._spells?.[index];
    const put = (sp,rank) => {
      const all = [...(e._spells || [])], v = sp && {id:sp.id,name:sp.name_ko,rank:sp.is_cantrip ? 0 : s.pick === 'one' ? s.rank : rank};
      if (!sp) all.splice(index,1);
      else if (cur) all[index] = v;
      else if (s.pick === 'one') all.splice(0,all.length,v);
      else all.push(v);
      e._spells = all;
      repaint();
      save();
    };
    DesktopSpells.pickFor({title:e.name + ', 담을 주문',rank:s.rank,many:s.pick === 'many',only:s.only,current:cur,pick:put});
  }
  function entry(e) {                // 설명 창에 쓸 자료. 이름이 비슷한 다른 등급과 섞이지 않게 물건이 지닌 식별자로 찾는다
    if (!e?._data) return null;
    if (isBlank(e)) return {...e._data};
    const doc = docOf(e), hit = doc && !e._isRune ? PF2eEquip.toLegacy(doc) : null;
    const plate = hit && e._type === 'shield' ? PF2eEquip.shieldStats(e._data,state.equip.includes(e) ? _getAttachedRunes(state.equip.indexOf(e)) : e._runes) : null;
    const item = plate ? {...hit,...plate,bt:Math.floor(plate.hp / 2)} : hit || e._data;
    return item.desc || item._desc || item.summary ? {...item,desc:item.desc || item._desc || item.summary} : null;
  }
  const kindOf = e => e._isRune ? 'rune' : ['weapon','armor','shield'].includes(e._type) ? e._type : 'gear';
  function info(ref) { const e = at(ref); if (e) showInfo(kindOf(e),e.name,ref); }
  // 획득한 뒤: 주문을 담는 물건이면 고르는 창을 이어서 연다
  function received(e) {
    const i = state.equip.indexOf(e);
    if (i >= 0 && spells(e)?.pick) choose('e' + i);
  }
  return {at,tracks,bar,tag,tap,rest,spells,below,choose,rune,entry,info,received,blankStaff,BLANK};
})();
