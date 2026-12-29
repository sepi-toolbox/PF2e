// PC와 모바일에서 기존 저장본의 슬롯 배열을 함께 사용한다.
// 즉흥 시전에서는 배열이 레퍼토리, used가 그 랭크의 독립된 사용 횟수다.
const DesktopSpells = (() => {
  const el = id => document.getElementById(id);
  const FLAME = '<svg aria-hidden="true" viewBox="0 0 18 22"><path d="M8 2c0 6-6 8-6 13a7 7 0 0 0 14 0c0-3-1-5-3-7 0 2-.5 3-1.5 4C12 8 11 5 8 2Z"/></svg>';
  const traditions = {arcane:'비전', divine:'신성', occult:'오컬트', primal:'원시'};
  const node = (tag, cls, label) => {
    const n = document.createElement(tag);
    n.className = cls;
    if (label != null) n.textContent = label;
    return n;
  };
  const button = (cls, label, fn, title) => {
    const n = node('button',cls,label);
    n.type = 'button';
    n.onclick = fn;
    if (title) { n.title = title; n.setAttribute('aria-label',title); }
    return n;
  };
  function timeLabel(value) {
    return String(value || '').replace(/up to /gi,'최대 ').replace(/(\d+)\s*(round|minute|hour|day|week|month|year)s?\b/gi,
      (_,n,u) => n + ({round:'라운드',minute:'분',hour:'시간',day:'일',week:'주',month:'개월',year:'년'})[u.toLowerCase()])
      .replace(/until the (start|beginning) of your next turn/gi,'다음 턴 시작까지')
      .replace(/until the end of your next turn/gi,'다음 턴 종료까지')
      .replace(/until the end of (the|your) target's next turn/gi,'대상의 다음 턴 종료까지')
      .replace(/until the end of your turn/gi,'이번 턴 종료까지')
      .replace(/until (your next|the next time you make your) daily preparations/gi,'다음 매일 준비까지')
      .replace(/until you leave the stance/gi,'자세 해제까지').replace(/unlimited/gi,'무제한')
      .replace(/see text/gi,'설명 참조').replace(/until (expended|discharged)/gi,'소모까지').replace(/until dismissed/gi,'해제까지')
      .replace(/ or /gi,' 또는 ').replace(/until your next turn/gi,'다음 턴까지').replace(/sustained/gi,'유지').replace(/varies/gi,'가변');
  }
  function durationLabel(sp) {
    const duration = sp?._doc?.system?.duration;
    const text = timeLabel(duration?.value);
    return duration?.sustained && !text.includes('유지') ? ('유지 '+text).trim() : text;
  }
  function action(sp) {
    const cell = node('span','ps-action');
    const a = sp?.actions || '';
    if (/^[123](?:\s*(?:to|or|[-~–])\s*[123])?$|^(반응|자유)$/.test(a)) cell.innerHTML = getActionIcons(a);
    else cell.textContent = timeLabel(a);
    if (a) cell.title = /^[123]$/.test(a) ? a+'행동' : timeLabel(a);
    return cell;
  }
  const keyFor = rank => rank || 'cantrip';
  const choices = (p,r) => p.extra
    ? (r ? p.data.slots?.[r] : p.data.cantrips) || []
    : state.preparedSpells?.[keyFor(r)] || [];
  const baseCount = (p,r) => Number(r ? (p.extra ? p.entry.slots : state.spellSlots)?.[r] || 0 :
    (p.extra ? p.entry.cantrips : state.cantripSlots) ?? 5);
  const capacity = (p,r) => baseCount(p,r) + (p.extra ? 0 : Number(state.bonusSpellSlots?.[r] || 0));
  const spontaneous = p => p.type === 'spontaneous';
  const curriculum = (p,r,i) => !p.extra && p.id === 'wizard' && _isCurriculumSlot(r,i,baseCount(p,r));
  const granted = (p,r) => p.source !== 'class' || !spontaneous(p) ? [] :
    (state.spells?.[r ? 'known':'cantrip'] || []).filter(x=>x && (!r || +x.rank === r));
  const update = () => { renderSpells(); save(); };
  function slot(p,r,i,sp) {
    const key = keyFor(r), prev = choices(p,r)[i];
    if (p.extra) {
      const d = _xcastData(p.id);
      const arr = r ? (d.slots[r] ||= []) : d.cantrips;
      arr[i] = sp ? {id:sp.id,name:sp.name_ko} : null;
    } else {
      const all = state.preparedSpells ||= {};
      (all[key] ||= [])[i] = sp?.id || null;
      if (prev && spellSame(state.signatureSpells?.[r],prev) && !all[key].some(s=>spellSame(s,prev))) delete state.signatureSpells[r];
    }
    // 교체해도 이미 쓴 횟수는 그대로 유지한다.
    update();
  }
  function cast(p,r,i) {
    if (p.font) {
      const used = state.spellSlotsUsed ||= {};
      used.font = {...p.used.font, [i]:!p.used.font[i]};
      state.divineFontUsed = Object.values(used.font).filter(Boolean).length;
      update();
    } else if (p.extra) xcastToggle(p.id,r,i);
    else togglePreparedCast(r,i);
  }
  // 이름 칸: 주문 그림 + 이름(희귀도 색)
  function nameCell(sp,name) {
    const n = node('span','ps-name'), t = node('span',rarClass('spell',sp),name);
    n.append(iconNode('spell',sp),t);
    return n;
  }
  function row(p,r,i,ref,tag='',sharedIndex=-1) {
    const id = spellSlug(ref), sp = id && getSpell(id);
    const name = ref ? spellDisplay(ref) : '미선택';
    const shared = spontaneous(p);
    const spent = r && !shared && !!p.used?.[p.font ? 'font' : r]?.[i];
    const line = node('div','ps-line'+(spent?' spent':''));
    if (r) {
      const btn = button('ps-cast',spent?'복원':'시전',()=>cast(p,r,shared?sharedIndex:i),
        name+' '+(spent?'복원':'시전'));
      btn.disabled = !spent && (!ref || (shared && sharedIndex < 0));
      line.append(btn);
    } else line.append(node('span','ps-blank'));
    const fixed = i < 0 || p.font;
    const pick = button('ps-pick'+(ref?'':' empty'),null,()=>{
      if (fixed) openDetail(pick,sp,id,p.entry?.atk);
      else picker(p,r,i,ref);
    }, name+(fixed?' 상세 보기':r? ': '+r+'랭크 주문 선택':': 캔트립 선택'));
    const label = nameCell(sp,name);
    if (curriculum(p,r,i)) tag = '교육과정';
    if (!tag && r && sp && sp.rank < r) tag = '고양';
    if (tag) label.append(node('small','ps-source',tag));
    pick.append(label,...cells(sp));
    line.append(pick);
    if (fixed) line.classList.add('ps-fixed');
    if (shared && p.source === 'class' && ref && r && getLevel() >= 3 && tag !== '대표 주문') {
      const on = spellSame(state.signatureSpells?.[r],id);
      const sig = button('ps-sig',null,()=>setSignatureSpell(r,on?null:id),name+' 대표 주문 '+(on?'해제':'지정'));
      sig.innerHTML = PFUI.icon('medal');
      sig.setAttribute('aria-pressed',String(on));
      line.append(sig);
    }
    return line;
  }

  function rankBlock(p,r) {
    const count = capacity(p,r);
    const shared = spontaneous(p);
    const section = node('section','ps-rank');
    section.dataset.rank = r;
    section.append(node('h3','ps-heading',r ? r+'랭크 주문' : cantripTitle()));
    let next = -1;
    if (r && shared) {
      const pips = node('div','ps-pips');
      for (let j=0;j<count;j++) {
        const spent = !!p.used?.[r]?.[j];
        if (!spent && next < 0) next = j;
        const pip = button('ps-pip'+(spent?' spent':''),null,()=>cast(p,r,j),r+'랭크 '+(j+1)+'번 슬롯 '+(spent?'복원':'사용'));
        pip.innerHTML = FLAME;
        pips.append(pip);
      }
      section.append(pips);
    }
    const slots = choices(p,r);
    const ids = new Set(slots.filter(Boolean).map(spellSlug));
    const grants = granted(p,r).filter(x=>!ids.has(spellSlug(x)));
    // 혈통·신비로 정해진 레퍼토리 칸과 뮤즈가 추가로 주는 주문을 구별한다.
    const reserved = ['sorcerer','oracle'].includes(p.id) ? grants.filter(x=>x._auto && !x._sourceFeat).length : 0;
    const editable = shared ? Math.max((r ? baseCount(p,r):count)-reserved,slots.findLastIndex(Boolean)+1) : count;
    for (let i=0;i<editable;i++) section.append(row(p,r,i,slots[i],'',next));
    for (const x of grants) {
      section.append(row(p,r,-1,x,x._source || '추가 주문',next));
      ids.add(spellSlug(x));
    }
    if (shared && r && p.source === 'class' && getLevel() >= 3) {
      for (const [rank,id] of Object.entries(state.signatureSpells || {})) {
        if (!id || +rank === r || ids.has(id) || !(getSpell(id)?.rank <= r)) continue;
        if (![...choices(p,+rank),...granted(p,+rank)].some(x=>spellSame(x,id))) continue;
        section.append(row(p,r,-1,id,'대표 주문',next));
        ids.add(id);
      }
    }
    return section;
  }
  // 열 머리글은 Pathbuilder처럼 묶음마다 둔다(제목·불꽃 바로 아래).
  function columns(host) {
    host.querySelectorAll('.ps-columns').forEach(n=>n.remove());
    for (const h of host.querySelectorAll('.ps-heading')) {
      const head = node('div','ps-columns');
      for (const s of ['','','','지속시간','사거리']) head.append(node('span','',s));
      head.append(node('span','ps-save','내성'),node('span','ps-target','범위와 대상'));
      (h.nextElementSibling?.matches('.ps-pips') ? h.nextElementSibling : h).after(head);
    }
  }
  // 이름 뒤의 칸: 행동 | 지속시간 | 사거리 | 내성 | 범위·대상
  function cells(sp,time) {
    const cell = (cls,text) => { const n = node('span',cls,sp ? text||'—' : ''); if (sp && text) n.title = text; return n; };
    return [time || action(sp),cell('ps-duration',durationLabel(sp)),cell('ps-range',sp?.range),
      cell('ps-save',sp?.defense),cell('ps-target',[sp?.area,sp?.target].filter(Boolean).join(', '))];
  }
  // 집중·선천·의식 주문도 일반 주문과 같은 행으로 그린다. 다른 것은 묶음 이름과 「시전」이 쓰는 자원뿐이다.
  // o: {rank, tag, spent, cast, castTitle, disabled, castTime, extra, remove}
  // 행 아래로 상세를 펼친다. 시전 시간은 행과 같은 표기로 바꾼다. 닫혔으면 null.
  function openDetail(pick,sp,id,atk) {
    toggleSpellInline(pick,id,atk);
    const detail = pick.closest('.ps-line').nextElementSibling;
    if (!detail?.classList.contains('spell-inline-detail')) return null;
    if (sp) detail.querySelector('.spell-actions')?.replaceChildren(action(sp));
    return detail;
  }
  function plainRow(ref,o) {
    const id = spellSlug(ref), sp = (id && getSpell(id)) || getSpell(ref?.name);
    const name = sp ? spellDisplay(sp) : ref?.name || String(ref);
    const line = node('div','ps-line ps-fixed'+(o.spent?' spent':''));
    if (o.cast) {
      const btn = button('ps-cast',o.spent?'복원':'시전',o.cast,name+' '+(o.spent?'복원':'시전'));
      btn.disabled = !!o.disabled;
      line.append(btn);
    } else line.append(node('span','ps-blank'));
    const pick = button('ps-pick',null,()=>{
      const detail = openDetail(pick,sp,sp?.id || name,o.atk);
      if (!detail) return;
      if (o.extra) { const box = node('div','ps-ritual-info'); box.innerHTML = o.extra(); detail.prepend(box); }
      if (o.remove) detail.append(button('spell-bonus-btn ps-remove','목록에서 지우기',o.remove));
    },name+' 상세 보기');
    const label = nameCell(sp,name);
    for (const t of [o.tag].flat().filter(Boolean)) label.append(node('small','ps-source',t));
    pick.append(label,...cells(sp,o.castTime && node('span','ps-action',o.castTime)));
    line.append(pick);
    return line;
  }
  function group(host,title,rows) {
    if (!rows.length) return;
    const section = node('section','ps-rank');
    section.append(node('h3','ps-heading',title),...rows);
    host.append(section);
  }
  const cantripTitle = () => '캔트립 ('+autoRank()+'랭크로 고양)';
  const autoRank = () => Math.min(10,Math.max(1,Math.ceil((getLevel() || 1)/2)));
  // 집중 점수도 주문 슬롯처럼 제목 바로 아래에 불꽃으로 둔다.
  function focusPips(max,cur) {
    const pips = node('div','ps-pips');
    for (let i=0;i<max;i++) {
      const spent = i<max-cur;   // 슬롯처럼 왼쪽부터 꺼진다
      const pip = button('ps-pip'+(spent?' spent':''),null,()=>changeFocusPoints(spent?1:-1),'집중 점수 1점 '+(spent?'회복':'사용'));
      pip.innerHTML = FLAME;
      pips.append(pip);
    }
    return pips;
  }
  function drawFocus() {
    const host = el('spells-focus'), all = state.spells?.focus || [];
    host.replaceChildren();
    const points = Number(el('fp-cur')?.value || 0), rows = {can:[],reg:[]};
    all.forEach((x,i)=>{
      if (!x) return;
      const sp = getSpell(spellSlug(x)) || getSpell(x.name);
      const can = sp ? sp.is_cantrip : (x.name || '').includes('캔트립');
      rows[can?'can':'reg'].push(plainRow(x,{
        tag:x._source ? x._source.split(' (')[0].trim() : '',
        cast:can ? null : ()=>changeFocusPoints(-1),
        disabled:points<1,
        remove:x._auto ? null : ()=>removeSpell('focus',i),
      }));
    });
    group(host,cantripTitle(),rows.can);
    const max = Number(el('fp-max')?.value || 0);
    if (rows.reg.length || max) {
      const section = node('section','ps-rank');
      section.append(node('h3','ps-heading',autoRank()+'랭크 집중 주문'),focusPips(max,points),...rows.reg);
      host.append(section);
    }
    columns(host);
  }
  // 머리줄: 모든 탭이 DC·주문 명중, 숙련 등급, 능력치·숙련 값을 같은 순서로 보여 준다.
  function statBar(bar,c,prefix='') {
    bar.replaceChildren();
    if (!c) return;
    const teml = node('div','spell-teml');
    ['T','E','M','L'].forEach((t,i)=>teml.append(node('span','teml '+t.toLowerCase()+(c.rank===i+1?' on':''),t)));
    const base = _castParts(c), parts = node('div','ps-stats');
    for (const [k,v] of [[(base.key || '—').slice(0,3).toUpperCase(),base.keyMod],['Prof',base.prof],['Item',0]]) {
      const box = node('div','');
      box.append(node('div','bd-label',k),node('div','bd-val',v));
      parts.append(box);
    }
    bar.append(node('div','spell-header-dc',prefix+'DC '+c.dc+' (주문 명중 '+fmtBonus(c.atk)+')'),teml,parts);
    addPrint(bar);
  }
  function drawInnate() {
    // Pathbuilder처럼 전통마다 DC 줄과 묶음을 따로 둔다.
    const host = el('spells-innate'), all = state.spells?.innate || [], trads = new Map(), entry = castInnate();
    host.replaceChildren();
    const usedAll = state.innateSpellsUsed ||= {};
    all.forEach((x,i)=>{
      if (!x) return;
      const sp = getSpell(spellSlug(x)) || getSpell(x.name);
      const can = x.type==='cantrip' || !!sp?.is_cantrip;
      const free = can || /^자유/.test(x.uses || '');
      const max = free ? 0 : parseInt((x.uses || '').match(/(\d+)회/)?.[1]) || 1;
      const used = Math.min(max,usedAll[i] || 0), spent = !free && used>=max;
      const rank = can ? 0 : Number(x.rank || sp?.rank || 1);
      const uses = free ? (can ? '' : '자유 시전') : (x.uses || '하루 1회')+(max>1 ? ', '+(max-used)+'회 남음' : '');
      const line = plainRow(x,{
        atk:entry?.atk,
        tag:[x._source ? x._source.split(' (')[0].trim() : '',uses], spent,
        cast:free ? null : ()=>{ usedAll[i] = spent ? 0 : used+1; update(); },
      });
      const trad = x.tradition || '', by = trads.get(trad) || trads.set(trad,new Map()).get(trad);
      by.set(rank,[...(by.get(rank) || []),line]);
    });
    for (const [trad,by] of trads) {
      if (entry) {
        const bar = node('div','spell-header-bar');
        statBar(bar,entry,trad ? trad+' ' : '');
        host.append(bar);
      }
      for (const r of [...by.keys()].sort((a,b)=>a-b)) group(host,r?r+'랭크 주문':cantripTitle(),by.get(r));
    }
    columns(host);
  }
  function drawRituals() {
    const host = el('ritual-list'), by = new Map();
    host.replaceChildren();
    (state.rituals || []).forEach((slug,i)=>{
      const sp = getSpell(slug), info = sp && _ritualInfo(sp), r = sp?.rank || 1;
      by.set(r,[...(by.get(r) || []),plainRow(slug,{castTime:info?.cast || '—',extra:sp ? ()=>_ritualMetaHtml(sp) : null,remove:()=>removeRitual(i)})]);
    });
    for (const r of [...by.keys()].sort((a,b)=>a-b)) group(host,r+'랭크 의식',by.get(r));
    if (!by.size) host.append(node('div','ritual-empty','아는 의식이 없습니다. ‘＋ 의식 추가’로 넣으세요.'));
    columns(host);
  }
  function draw(p,cantrips,ranks) {
    cantrips.replaceChildren();
    ranks.replaceChildren();
    if (!p) return;
    if (capacity(p,0)) cantrips.append(rankBlock(p,0));
    for (let r=1;r<=10;r++) if (capacity(p,r)) ranks.append(rankBlock(p,r));
    columns(cantrips);
    columns(ranks);
  }
  function font(pr,visible) {
    el('spell-divine-font-section').style.display = visible?'':'none';
    const body = el('divine-font-body');
    body.replaceChildren();
    if (!visible) return;
    if (!state.divineFont || state._invalidChoices?.divineFont) {
      body.append(button('spell-bonus-btn ps-font-choice','신성 원천 선택',openDivineFontPicker));
      return;
    }
    const total = getDivineFontSlots(), count = Math.min(state.divineFontUsed || 0,total);
    let flags = state.spellSlotsUsed?.font || {};
    if (Object.keys(flags).some(i=>+i>=total) || Object.values(flags).filter(Boolean).length !== count) {
      flags = Array.from({length:total},(_,i)=>i>=total-count);
    }
    const p = {...pr,font:true,used:{font:flags}};
    const rank = Math.min(10,Math.ceil((getLevel() || 1)/2));
    body.append(node('h3','ps-heading',rank+'랭크 주문'));
    for (let i=0;i<total;i++) body.append(row(p,rank,i,state.divineFont));
    columns(body);
  }

  function picker(p,r,i,ref) {
    const book = ['wizard','witch'].includes(p.id);
    const inherited = new Set(Object.values(!p.extra && state.familiarSpells || {}).flat().map(spellSlug));
    const marks = {...state.spellbookMarks?.[p.id]};
    const marked = id => marks[id] ?? inherited.has(id);
    const curr = curriculum(p,r,i) ? _wizardCurriculumSet() : null;
    const deity = p.source==='class' ? deitySpellSlugSet() : new Set();
    const known = new Set(spontaneous(p) ? [...choices(p,r).filter((_,j)=>i!==j),...granted(p,r)].filter(Boolean).map(spellSlug) : []);
    const trad = p.tradition;
    if (!trad && p.source === 'archetype') {
      alert('성장 빌더에서 이 헌신의 주문 전통을 먼저 선택하세요.');
      return;
    }
    let tradition = trad, rank = 0, onlyBook = false, dirty = false;
    let selected = ref && getSpell(spellSlug(ref));
    const current = selected || null, closed = current && _closedNote('spells',current.id);   // 이 칸에 골라 둔 주문
    const overlay = el('modal-overlay'), list = el('modal-options');
    const narrow = _isNarrowLayout();
    const detail = narrow ? node('div','ps-preview') : el('modal-detail');
    const search = el('modal-search'), filters = el('modal-filterbar');
    const pool = _allSpells().filter(s=>!s.is_focus && !s._doc?.system?.ritual &&
      (r ? (p.many || !s.is_cantrip) && s.rank <= r : s.is_cantrip) && (!curr || curr.has(s.id)) && (!p.only || p.only.includes(s.id)));
    let atRank = p.rank;   // 지팡이에 담을 랭크
    const allowed = s => !trad || s.traditions.includes(trad) || deity.has(s.id) || curr?.has(s.id);
    modalType = 'desktop-spell';
    overlay.classList.add('pc-spell-picker');
    overlay.classList.remove('hidden');
    el('modal-title').textContent = p.title || [p.name,r?r+'랭크':'캔트립',curr?'교육과정':spontaneous(p)?'레퍼토리':'주문 준비'].join(', ');
    search.style.display = '';
    search.value = '';
    PickerTools.open('spell',()=>refresh(),{skip:['rank']});
    function apply() {
      if (dirty) (state.spellbookMarks ||= {})[p.id] = marks;
      closeModal();
      if (p.pick) { if (selected) p.pick(selected,Math.max(atRank || 0,selected.rank)); }
      else if (selected && !spellSame(ref,selected.id)) slot(p,r,i,selected);
      else if (dirty) update();
    }
    _pickerFooter(apply);
    if (ref) overlay.querySelector('.modal-footer').prepend(button('btn ps-clear',p.pick ? '해제' : '비우기',()=>{
      closeModal(); if (p.pick) p.pick(null); else slot(p,r,i,null);
    }));
    function preview(s) {
      selected = s;
      if (narrow) {
        detail.remove();
        const row = list.querySelector('.ps-choice.selected');
        if (s && row) {
          row.after(detail);
          row.scrollIntoView({block:'start'});
        }
      }
      detail.replaceChildren();
      if (s) {
        detail.append(node('div','modal-detail-title '+rarClass('spell',s),s.name_ko), node('div','modal-detail-en',s.name_en));
        if (known.has(s.id)) detail.append(node('p','ps-warning','이미 같은 랭크에 등록된 주문입니다.'));
        else if (!allowed(s)) detail.append(node('p','ps-warning',traditions[trad]+' 전통의 주문만 선택할 수 있습니다.'));
        else if (r && s.rank < r && !p.many) detail.append(node('p','ps-warning',s.rank+'랭크에서 '+r+'랭크로 고양'));
        if (p.many && !s.is_cantrip) detail.append(rankChips(s));
        const desc = node('div','modal-detail-desc');
        desc.innerHTML = _learnSpellDetailHtml({...s, duration:durationLabel(s)},p.entry?.atk);
        desc.querySelector('.spell-actions')?.replaceChildren(action(s));
        detail.append(desc);
      } else detail.append(node('div','modal-detail-empty','목록에서 주문을 선택하세요.'));
      detail.scrollTop = 0;
      _pickerReady(!!s && allowed(s) && !known.has(s.id) || dirty && !s);
    }
    function rankChips(s) {
      const box = node('div','ps-ranks'), draw = () => {
        box.replaceChildren(node('span','','담을 랭크'));
        for (let j=s.rank;j<=r;j++) {
          const b = button('ps-filter',String(j),()=>{atRank=j;draw();},j+'랭크로 담기');
          b.setAttribute('aria-pressed',String(j === Math.max(atRank || 0,s.rank)));
          box.append(b);
        }
      };
      draw();
      return box;
    }
    function tabs() {
      filters.replaceChildren();
      const add = (text,active,fn) => {
        const b = button('ps-filter',text,()=>{fn();tabs();refresh();});
        b.setAttribute('aria-pressed',String(active));
        filters.append(b);
      };
      for (const [v,name] of Object.entries(traditions)) add(name,v===tradition,()=>{tradition = !trad && v===tradition ? null : v;});
      if (book) add(p.id==='witch'?'사역마':'주문서',onlyBook,()=>{onlyBook=!onlyBook;});
      if (r>1) {
        filters.append(node('div','ps-break'));
        for(let j=0;j<=r;j++) add(j?String(j):'전체',rank===j,()=>{rank=j;});
        if (p.many) add('캔트립',rank===-1,()=>{rank=-1;});
      }
    }
    function listRows() {
      const hits = [];
      const fragment = document.createDocumentFragment();
      for (const s of pool) {
        if (tradition && !s.traditions.includes(tradition) && !(tradition===trad && allowed(s))) continue;
        if (rank && (rank<0 ? !s.is_cantrip : s.is_cantrip || rank!==s.rank) || onlyBook && !marked(s.id)) continue;
        if (!PickerTools.match(s,search.value)) continue;
        hits.push(s);
      }
      // 고를 수 없는 주문(전통이 다르거나 이미 배운 것)은 아래에 따로 묶는다. 정렬은 저마다 묶음 안에서만 바뀐다.
      const sorted = PickerTools.run(hits), can = s => allowed(s) && !known.has(s.id);
      const head = text => fragment.append(node('div','opt-section-header',text));
      // 골라 둔 주문은 맨 위. 목록에 없는 자료면 필터와 상관없이 보인다.
      const pin = current && (closed ? PickerTools.match(current,search.value) : sorted.some(s=>s.id===current.id)) ? current : null;
      const rest = sorted.filter(s => s.id !== pin?.id), no = rest.filter(s => !can(s)), yes = rest.filter(can);
      if (pin) head(closed || _PIN_NOW);
      for (const s of [...(pin ? [pin] : []),...yes,...no]) {
        if (s === yes[0] && (pin || no.length)) head('고를 수 있는 주문');
        if (s === no[0]) head('고를 수 없는 주문');
        const line = node('div','ps-choice');
        line.dataset.id = s.id;
        if (selected?.id===s.id) line.classList.add('selected');
        if (book) {
          const b = button('ps-book',null,()=>{
            marks[s.id] = !marked(s.id);
            dirty = true;
            b.setAttribute('aria-pressed',String(marked(s.id)));
            if (onlyBook) {
              if (selected?.id===s.id) selected = null;
              listRows();
              preview(selected);
            }
            if (!selected) _pickerReady(true);
          },s.name_ko+(p.id==='witch'?' 사역마':' 주문서')+' 표시 전환');
          b.innerHTML = PFUI.icon('book');
          b.setAttribute('aria-pressed',String(marked(s.id)));
          line.append(b);
        }
        const pick = button('ps-option',null,()=>{
          const collapse = narrow && line.classList.contains('selected');
          list.querySelector('.selected')?.classList.remove('selected');
          if (collapse) { preview(null); return; }
          line.classList.add('selected');
          preview(s);
        });
        pick.append(iconNode('spell',s) || node('span',''),node('span','ps-title '+rarClass('spell',s),s.name_ko),action(s),node('span','ps-level',r && !s.is_cantrip?s.rank+'랭크':'캔트립'));
        line.append(pick);
        fragment.append(line);
      }
      if (!fragment.childElementCount) fragment.append(node('div','modal-detail-empty',curr?'조건에 맞는 교육과정 주문이 없습니다.':'조건에 맞는 주문이 없습니다.'));
      list.replaceChildren(fragment);
    }
    function refresh() { preview(null); listRows(); list.scrollTop=0; }
    search.oninput = refresh;
    tabs();
    listRows();
    preview(selected);
    list.scrollTop = 0;
    if (!narrow) search.focus();
  }

  function printSheet() {
    const sheet = node('article','ps-printout');
    sheet.append(node('h2','',[el('f-name').value,_isNarrowLayout()?'주문':el('panel-spells').querySelector('.spell-subtab.active')?.textContent].filter(Boolean).join(', ')));
    // PC는 현재 탭만, 모바일은 한 화면에 표시된 모든 주문을 인쇄한다.
    for (const source of el('panel-spells').querySelectorAll(':scope > [id^=spell-content-],:scope > .ps-extra')) {
      if (!source.getClientRects().length) continue;
      const copy = source.cloneNode(true);
      const nodes = copy.querySelectorAll('*');
      source.querySelectorAll('*').forEach((orig,i)=>{
        if (orig.matches('.ps-duration,.ps-range,.ps-save,.ps-target,.ps-columns,.ps-blank')) return;
        if (nodes[i] && getComputedStyle(orig).display==='none') nodes[i].remove();
      });
      copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
      copy.removeAttribute('id');
      sheet.append(copy);
    }
    document.body.append(sheet);
    const cleanup = ()=>sheet.remove();
    window.addEventListener('afterprint',cleanup,{once:true});
    window.print();
  }
  function addPrint(bar) {
    if (bar && !bar.querySelector('.ps-print')) bar.append(button('spell-bonus-btn ps-print pf-print','인쇄',printSheet));
  }
  function selectExtra(tab) {
    el('panel-spells').querySelectorAll('.ps-extra-tab,.ps-extra').forEach(n=>{
      if (n.classList.contains('ps-extra-tab')) n.classList.toggle('active',n.dataset.tab===tab);
      else n.hidden = !_isNarrowLayout() && n.dataset.tab!==tab;
    });
  }
  let last;
  function resetLayout() {
    if (modalType==='desktop-spell') closeModal();
    el('panel-spells').querySelectorAll('.ps-extra-tab,.ps-extra,.ps-print,.ps-band').forEach(n=>n.remove());
    if (!el('panel-spells').querySelector('.spell-subtab.active')) switchSpellSubtab('class');
    last = null;
  }
  function render(pr,hasFont) {
    const panel = el('panel-spells');
    const prev = panel.querySelector('.spell-subtab.active');
    const old = prev?.dataset.tab || prev?.id.replace('spell-subtab-','');
    panel.querySelectorAll('.ps-extra-tab,.ps-extra,#spell-extra-casters').forEach(n=>n.remove());
    const header = el('spell-content-class').querySelector('.spell-header-bar');
    addPrint(header);
    addPrint(el('spell-content-focus').querySelector('.spell-header-bar'));
    addPrint(el('spell-content-ritual').querySelector('.ritual-top'));
    drawFocus();
    drawInnate();
    drawRituals();
    draw(pr && {...pr,used:state.spellSlotsUsed},el('spells-cantrip'),el('spell-ranks-container'));
    const showFont = hasFont || (pr?.source === 'class' && pr.id === 'cleric' && state.selectedClass.deity_skill);
    el('spell-subtab-font').style.display = showFont ? '' : 'none';
    font(pr,showFont);
    const extras = (_core()?.casting || []).filter(c=>c.source==='archetype' && !(pr?.source==='archetype' && c.name===pr.id));
    for (const c of extras) {
      const name = (PF2eClass.getClassLegacy(c.name)?.name || c.name)+' 헌신';
      const tab = 'extra-'+c.name;
      const link = node('span','spell-subtab ps-extra-tab',name);
      link.dataset.tab = tab;
      link.onclick = ()=>switchSpellSubtab(tab);
      el('spell-subtab-focus').before(link);
      const block = node('div','ps-extra');
      block.dataset.tab = tab;
      const bar = node('div','spell-header-bar');
      statBar(bar,c);
      bar.querySelector('.ps-print').before(node('span','ps-trad',traditions[c.tradition] || '전통 미선택'));
      const can = node('div','ps-can'), ranks = node('div','ps-levels');
      const data = state.extraCasters?.[c.name] || {};
      draw({...c,entry:c,id:c.name,extra:true,name,data,used:data.used},can,ranks);
      block.append(bar,can,ranks);
      panel.append(block);
    }
    const key = [pr?.source,pr?.id,state.selectedClass?.id].join('/');
    const visible = [...panel.querySelectorAll('.spell-subtab')].filter(t=>t.style.display!=='none').map(t=>t.dataset.tab||t.id.replace('spell-subtab-',''));
    // 같은 슬롯을 휴대폰에서는 하나의 세로 목록, 넓은 화면에서는 탭으로 표시한다.
    panel.querySelectorAll('.ps-band').forEach(h=>h.remove());
    if (_isNarrowLayout()) {
      for (const t of visible) {
        const extra = t.startsWith('extra-');
        const block = extra ? [...panel.querySelectorAll('.ps-extra')].find(n=>n.dataset.tab===t)
          : el(t==='font'?'spell-divine-font-section':'spell-content-'+t);
        const name = extra ? [...panel.querySelectorAll('.ps-extra-tab')].find(n=>n.dataset.tab===t).textContent
          : el('spell-subtab-'+t).textContent;
        block.prepend(node('h2','sheet-band ps-band',name));
      }
    }
    switchSpellSubtab(last===key && visible.includes(old) ? old : visible[0]);
    last = key;
  }
  const still = draw => (...a) => { const back = _scrollMark(); draw(...a); back(); };
  // 완드·두루마리·빈 지팡이에 담을 주문. o: {title, rank, many, only, current:{id,rank}, pick(주문 | null, 랭크)}
  function pickFor(o) {
    picker({id:'gear',source:'gear',extra:true,data:{},type:'prepared',title:o.title,many:o.many,only:o.only,rank:o.current?.rank,
      entry:castMain(),pick:o.pick},o.rank,0,o.current || null);
  }
  return {pickFor,render:still(render),drawFocus:still(drawFocus),drawRituals:still(drawRituals),selectExtra,resetLayout};
})();
