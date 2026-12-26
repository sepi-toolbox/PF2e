// 공용 장비·상태이상 선택창. PC는 좌우 분할, 모바일은 선택한 행 아래에 설명을 펼친다.
// 목록에서 고르는 동안에는 캐릭터에 쓰지 않는다.
const DesktopGear = (() => {
  const mobile = () => window.innerWidth <= 900;
  const el = id => document.getElementById(id);
  const overlay = el('modal-overlay');
  // 갑옷 옵션 창이 공용 모달 본문을 교체하므로 매번 현재 노드를 가져온다.
  let options, detail, search;
  function bindBody() {
    options = el('modal-options');
    detail = el('modal-detail');
    search = el('modal-search');
  }
  const footer = overlay.querySelector('.modal-footer');
  const groups = {
    all: ['전체', {all:'전체', weapon:'무기', armor:'갑옷', shield:'방패'}],
    gear: ['장비', {adventure:'모험 장비', ammo:'탄약', misc:'기타', attachment:'무기 부착물'}],
    consumable: ['소모품', {all:'전체', alchemical:'연금술', potion:'물약', oil:'기름', scroll:'두루마리', talisman:'부적', wand:'마법봉'}],
    magic: ['마법 아이템', {all:'전체', invested:'투자', wand:'마법봉', rune:'룬'}],
  };
  const combatFilters = {
    weapon: {all:'전체',simple:'단순',martial:'군용',advanced:'고급',unarmed:'비무장',proficient:'숙련'},
    armor: {all:'전체',light:'경장',medium:'중장',heavy:'중량',unarmored:'비무장'},
    shield: {},
  };
  let category, sub, catalog, catalogOwn, condition, combatType;   // catalogOwn = 목록을 만들 때의 신격 선호 무기
  const button = PFUI.button;
  function reference(name) {
    const link = el('pc-prd');
    if (!link) return;
    if (name) link.href = 'https://2e.aonprd.com/Search.aspx?q=' + encodeURIComponent(name);
    else link.removeAttribute('href');
    link.setAttribute('aria-disabled',String(!name));
  }
  function addReference() {
    const a = document.createElement('a');
    a.id = 'pc-prd';
    a.className = 'btn';
    a.textContent = 'PRD';
    a.title = 'Archives of Nethys에서 규칙 검색 (새 탭)';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    footer.append(a);
  }
  function resetSelection(keepScroll = false) {
    options.querySelector('.mobile-choice')?.remove();
    const prev = options.querySelector('.selected');
    prev?.classList.remove('selected');
    prev?.setAttribute('aria-expanded','false');
    for (const b of footer.querySelectorAll('.gear-action')) b.disabled = true;
    condition = modalSelected = null;
    detail.replaceChildren();
    if (!keepScroll) options.scrollTop = detail.scrollTop = 0;
    reference(null);
    if (el('pc-apply')) el('pc-apply').disabled = true;
  }
  function select(row, name) {
    const collapse = mobile() && row.classList.contains('selected');
    resetSelection(true);
    if (collapse) return false;
    for (const b of footer.querySelectorAll('.gear-action')) b.disabled = false;
    if (mobile()) {
      row.setAttribute('aria-expanded','true');
      overlay.querySelector('input:focus')?.blur();
    }
    row.classList.add('selected');
    detail.scrollTop = 0;
    reference(name);
    return true;
  }
  function expand(row) {
    if (!mobile()) return;
    const preview = document.createElement('div');
    preview.className = 'mobile-choice';
    detail.querySelector('.equip-give-buy')?.remove();
    preview.append(...detail.children);
    row.after(preview);
    reveal(row,preview);
  }
  function reveal(row,preview) {
    const top = row.getBoundingClientRect().top - options.getBoundingClientRect().top;
    if (top < 0 || top + row.offsetHeight + preview.offsetHeight > options.clientHeight)
      options.scrollTop += top - 3;
  }
  function conditions(id) {
    bindBody();
    modalType = 'condition-pick';
    overlay.classList.add('pc-conditions');
    overlay.classList.remove('hidden');
    el('modal-title').textContent = '상태이상 적용';
    search.style.display = '';
    search.value = '';
    el('modal-filterbar').replaceChildren();
    const apply = button('적용', () => {
      if (!condition || condition.auto) return;
      const c = condition;
      closeModal();
      if (c.valued) stepCardCondition(c.name, 1);
      else if (!state.conditions[c.name]) toggleCardCondition(c.name);
    });
    apply.id = 'pc-apply';
    footer.replaceChildren(apply, button('취소',closeModal));
    addReference();
    render();
    if (id) {
      const selected = Array.from(options.children).find(row=>row.dataset.condition === id);
      selected?.click();
      selected?.scrollIntoView({block:'nearest'});
    }
    if (!mobile()) search.focus();
  }
  function renderConditions(q) {
    const rows = CONDITIONS_DATA.filter(c => c.id !== 'broken' &&
      (!c.class_only || c.class_only === state.selectedClass?.id) &&
      (c.name + ' ' + c.en).toLowerCase().includes(q)).sort((a,b)=>a.en.localeCompare(b.en));
    for (const c of rows) {
      const value = Number(state.conditions[c.name] || 0);
      const row = button(c.name, () => {
        if (!select(row,c.en)) return;
        condition = c;
        const heading = document.createElement('h3');
        heading.textContent = c.name + ' · ' + c.en;
        const desc = document.createElement('p');
        desc.textContent = c.desc;
        detail.replaceChildren(heading,desc);
        PF2eData.loadCategory('conditions').then(()=>{
          if (!desc.isConnected) return;
          const html = PF2eData.descKo(PF2eData.get('conditions',c.id));
          if (html) {
            const body = document.createElement('div');
            body.innerHTML = resolveDescRefs(PF2eData.enrichDesc(html));
            const preview = desc.closest('.mobile-choice');
            desc.replaceWith(body);
            if (preview && row.getBoundingClientRect().top >= options.getBoundingClientRect().top)
              reveal(row,preview);
          }
        }).catch(()=>{}); // 전체 문서를 읽지 못하면 이미 표시된 요약을 유지한다.
        const max = c.valued ? c.max || 4 : 1;
        el('pc-apply').disabled = !!c.auto || value >= max;
        if (c.auto || value) {
          const note = document.createElement('p');
          note.textContent = c.auto ? '소지 부피에 따라 자동으로 적용됩니다.' :
            c.valued && value < max ? '현재 ' + value + '단계입니다. 적용하면 한 단계 올라갑니다.' :
            '이미 적용 중입니다. 시트에서 조정할 수 있습니다.';
          detail.append(note);
        }
        expand(row);
      }, 'opt-row');
      const en = document.createElement('small');
      en.textContent = c.en;
      row.append(en);
      if (value) {
        row.append(PFUI.iconNode('check'), c.valued ? ' ' + value : '');
        row.setAttribute('aria-description', '적용 중');
      }
      row.dataset.condition = c.id;
      options.append(row);
    }
  }
  // 분류는 장비 문서의 타입과 특성을 기준으로 한다. 룬은 부착 가능한 카탈로그를 우선한다.
  function buildCatalog() {
    const runes = getRuneCatalog();
    const runeIds = new Set(runes.map(r=>r.id));
    const entries = [];
    for (const item of PF2eEquip.list()) {
      if (runeIds.has(item.slug)) continue;
      if (['weapon','armor','shield'].includes(item.type)) {
        entries.push({item,group:'combat',kind:item.type,training:PF2eData.ref('equipment',item.slug)?.system?.category});
        continue;
      }
      const traits = item.traits;
      let group = 'gear', kind = 'adventure';
      if (item.type === 'ammo') kind = 'ammo';
      else if (item.type === 'treasure') kind = 'misc';
      else if (item.type === 'consumable') group = 'consumable';
      else if (traits.some(t=>['magical','arcane','occult','divine','primal','invested'].includes(t))) group = 'magic';
      else if (traits.some(t=>t.startsWith('attached'))) kind = 'attachment';
      entries.push({item,group,kind});
    }
    for (const r of runes) entries.push({item:r,group:'magic',kind:'rune'});
    const collator = new Intl.Collator('ko',{numeric:true});
    entries.sort((a,b) => Number(b.item.type==='kit')-Number(a.item.type==='kit') ||
      collator.compare(a.item.name_ko || '', b.item.name_ko || ''));
    return entries;
  }
  let catalogFailed = false;
  async function loadCatalog() {
    catalogFailed = false;
    render();
    const ok = await _ensureEquipData();
    if (!overlay.classList.contains('pc-gear-picker')) return;
    if (ok) { catalog = buildCatalog(); catalogOwn = deityWeaponSlug(); }
    catalogFailed = !catalog?.length;
    if (catalogFailed) catalog = null;
    render();
  }
  function renderGear(q) {
    if (!catalog) {
      if (catalogFailed) options.append('장비 목록을 불러오지 못했습니다.',button('다시 불러오기',loadCatalog,'btn gear-search-reset'));
      else options.textContent = '장비 목록을 불러오는 중…';
      return;
    }
    const max = el('pc-max-level').value;
    const query = PF2eEquip.searchKey(q);
    const rows = document.createDocumentFragment();
    for (const {item,group,kind,training} of catalog) {
      // 무기에 새기는 룬도 무기 부착물에서 찾을 수 있다.
      const weaponRune = category === 'gear' && sub === 'attachment' && kind === 'rune' && item.attachTo === 'weapon';
      if (combatType) {
        if (kind !== combatType || training?.endsWith('-barding')) continue;
        if (category !== 'all' && (category === 'magic') !== item.traits.includes('magical')) continue;
        if (sub === 'proficient') {
          if (Number(el('prof-weapon-' + training)?.value || 0) < 2) continue;
        } else if (sub && sub !== 'all' && training !== sub) continue;
      } else {
        if (!weaponRune && category !== 'all' && group !== category) continue;
        if (!weaponRune && sub && sub !== 'all' && kind !== sub && !item.traits?.includes(sub)) continue;
      }
      if (!PF2eEquip.matchesSearch(item,query)) continue;
      if (max !== '' && Number(item.level || 0) > Number(max)) continue;
      const row = button(item.name_ko || item.name_en, () => {
        if (!select(row,item.name_en || item.name_ko)) return;
        const entry = kind === 'rune' ? item : PF2eEquip.toLegacy(PF2eData.get('equipment',item.slug));
        if (item.type === 'kit') entry.bulk = kitContents(entry)?.bulk ?? entry.bulk;
        modalSelected = entry;
        showEquipDetail(entry);
        if (group === 'combat' && !combatType) {
          const note = document.createElement('p');
          note.className = 'gear-destination';
          note.textContent = kind === 'weapon'
            ? '획득 후 '+(mobile()?'공격':'무기')+' 탭에 표시됩니다.'
            : '획득 후 방어 탭의 여벌 갑옷 · 방패에서 장착할 수 있습니다.';
          detail.querySelector('.modal-detail-title').after(note);
        }
        detail.prepend(detail.querySelector('.equip-give-buy'));
        if (item.type === 'kit') detail.querySelector('.equip-give-buy label')?.remove();
        const badge = level.cloneNode(true);
        detail.querySelector('.modal-detail-title').append(badge);
        expand(row);
      },'opt-row');
      row.dataset.gear = item.slug || item.id;
      const level = document.createElement('span');
      level.className = 'gear-level';
      level.textContent = item.level ?? 0;
      level.title = '아이템 레벨';
      row.append(level);
      rows.append(row);
    }
    options.append(rows);
    if (!options.childElementCount && query && (category !== 'all' || (sub && sub !== 'all') || max !== '')) {
      const reset = button('전체에서 다시 검색',()=>{
        el('pc-max-level').value = '';
        choose('all');
      },'btn gear-search-reset');
      options.append('현재 필터에 맞는 항목이 없습니다.',reset);
    }
  }
  function render() {
    resetSelection();
    options.replaceChildren();
    const q = search.value.trim().toLowerCase();
    if (overlay.classList.contains('pc-conditions')) renderConditions(q);
    else renderGear(q);
    if (!options.hasChildNodes()) options.textContent = '조건에 맞는 항목이 없습니다.';
  }
  function choose(group) {
    category = group;
    const subs = el('equip-subtabs');
    const filters = Object.entries(combatFilters[combatType] || groups[group][1]);
    sub = filters[0]?.[0];
    for (const b of el('gear-cat-tabs').querySelectorAll('[data-cat]')) b.classList.toggle('active', b.dataset.cat === group);
    subs.replaceChildren();
    for (const [id,title] of filters) {
      const tab = button(title,()=>{
        sub = id;
        for (const b of subs.children) b.classList.toggle('active', b === tab);
        render();
      }, 'equip-subtab');
      tab.dataset.sub = id;
      tab.classList.toggle('active',id === sub);
      subs.append(tab);
    }
    render();
  }
  function custom() {
    if (combatType) {
      const type = combatType;
      closeModal();
      openCustomCreateModal(type, type, _equipGiveMode);
      return;
    }
    const cat = category === 'consumable' ? 'consumable' : sub === 'ammo' ? 'ammo' : sub === 'misc' ? 'treasure' : 'gear';
    closeModal();
    openCustomCreateModal('gear',cat);
  }
  function open(type = null) {
    combatType = type;
    bindBody();
    overlay.classList.add('pc-gear-picker');
    const tabs = el('gear-cat-tabs');
    tabs.replaceChildren();
    const sections = combatType ? {standard:['표준'],magic:['마법'],custom:['사용자 지정'],all:['전체']} : groups;
    for (const [id,[title]] of Object.entries(sections)) {
      if (id === 'custom') { tabs.append(button(title,custom,'equip-tab')); continue; }
      const tab = button(title,()=>choose(id),'equip-tab');
      tab.dataset.cat = id;
      tabs.append(tab);
    }
    if (!combatType) tabs.append(button('사용자 지정',custom,'equip-tab'));
    const filter = button('필터',()=>{
      const field = el('pc-max-level');
      field.hidden = !field.hidden;
      filter.setAttribute('aria-expanded',String(!field.hidden));
      if (field.hidden) {
        field.value='';
        if (mobile()) search.value='';
        render();
      } else if (mobile()) search.focus();
      else field.focus();
    },'gear-filter');
    if (mobile()) {
      filter.setAttribute('aria-label','검색 및 레벨 필터');
      filter.setAttribute('aria-expanded','false');
      filter.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M2 4h20L14 13v6l-4 2v-8z"/></svg>';
      tabs.prepend(filter);
    }
    const limit = document.createElement('input');
    limit.type='number'; limit.min=0; limit.placeholder='최대 레벨'; limit.id='pc-max-level';
    limit.setAttribute('aria-label','최대 아이템 레벨');
    limit.hidden=true;
    limit.oninput=render;
    if (mobile()) el('modal-filterbar').append(limit);
    else tabs.append(limit,filter);
    el('equip-subtabs').style.display='';
    const coins=el('modal-currency');
    footer.replaceChildren(button('닫기',closeModal));
    addReference();
    if (mobile()) {
      footer.firstChild.textContent=combatType?'취소':'완료';
      footer.append(button('획득',equipBrowseGive,'btn gear-action'),button('구매',equipBrowseBuy,'btn gear-action'),coins);
    } else footer.append(button('사용자 지정',custom),coins);
    for (const [unit,label] of Object.entries({pp:'백금화',gp:'금화',sp:'은화',cp:'동화'})) {
      const value = el('mc-'+unit);
      value.parentNode.dataset.label = label;
    }
    // 장비 탭에서 처음 검색할 때는 무기, 갑옷, 방패를 포함한다.
    search.placeholder = '이름 또는 종류 검색';
    choose(combatType ? 'standard' : 'all');
    if (!catalog || catalogOwn !== deityWeaponSlug()) loadCatalog();
    if (!mobile()) search.focus();
  }
  // 구성품이 있는 꾸러미는 원본 장비 문서의 수량을 사용한다.
  // 부피는 선택창에서만 미리 보여 주고 소지품 합산은 기존 코어에 맡긴다.
  function kitContents(entry) {
    const kit = PF2eData.get('equipment',entry.id);
    if (kit?.type !== 'kit') return null;
    const packs = Object.values(kit.system.items || {});
    if (packs.length !== 1 || !packs[0].isContainer) return null;
    const bag = packs[0];
    const items = [];
    let light = 0;
    for (const part of Object.values(bag.items || {})) {
      const data = PF2eEquip.getEquipLegacy(part.name);
      if (!data) return null;
      const qty = part.quantity || 1;
      const bulk = data.bulk === 'L' ? 0.1 : Number(data.bulk) || 0;
      light += Math.round(10 * bulk) * qty;
      items.push({name:data.name_ko, qty, bulk, _data:data, _invCat:data.invCat});
    }
    return {bulk:light/10, bag:{name:entry.name_ko, items, ignoreBulk:false}};
  }
  function receiveKit(entry) {
    if (!overlay.classList.contains('pc-gear-picker') || entry._ptype !== 'kit') return false;
    if (isOverloaded()) { alert('소지 한계를 초과해 배낭을 받을 수 없습니다.'); return true; }
    const pack = kitContents(entry);
    if (!pack) return false;
    (state.containers ||= []).push(pack.bag);
    renderContainers();
    renderEquip();
    recalcAll();
    save();
    closeModal();
    return true;
  }
  function print() {
    el('gear-print')?.remove();
    const paper = document.createElement('article');
    paper.id = 'gear-print';
    const line = (tag,content) => {
      const node = document.createElement(tag);
      node.textContent = content;
      paper.append(node);
    };
    line('h1', (el('f-name').value || '캐릭터')+' · 장비');
    line('p', Array.from(document.querySelectorAll('.currency-chip'),c=>c.title+' '+c.querySelector('input').value).join('   ·   '));
    line('p','총 부피 '+el('bulk-total').textContent+'   /   과적 기준 '+el('bulk-max').textContent+'   /   한계 '+el('bulk-limit').textContent);
    const items = (name, list) => {
      line('h2',name);
      for (const it of list) line('div',it.name+' × '+(it.qty || 1)+'     부피 '+(it.bulk || '—'));
    };
    items('기본 소지품',state.equip.filter(e=>!['weapon-shield','armor'].includes(_getInvCat(e)) && !(e._isRune && e._attachedTo != null)));
    for (const c of state.containers || []) items(c.name,c.items);
    if (state.formulas?.length) {
      line('h2','제조법');
      for (const f of state.formulas) line('div',f.name+' · '+f.level+'레벨');
    }
    document.body.append(paper);
    window.addEventListener('afterprint',()=>paper.remove(),{once:true});
    window.print();
  }
  el('active-conditions-list').addEventListener('click',event=>{
    const label = event.target.closest('.cond-current');
    if (label) conditions(label.dataset.condition);
  });
  window.matchMedia('(max-width:900px)').addEventListener('change',()=>{
    if (el('mobile-container')?.open) el('mobile-container').close();
    if (overlay.matches('.pc-gear-picker,.pc-conditions') || modalType==='condition-pick' ||
        (modalType==='equip-browse' && el('gear-cat-tabs') && el('equip-tab-container')?.style.display !== 'none')) closeModal();
  });
  return {open, conditions, render, print, receiveKit};
})();
