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
    consumable: ['소모품', {all:'전체', alchemical:'연금술', potion:'물약', oil:'기름', scroll:'두루마리', talisman:'부적', wand:'완드'}],
    magic: ['마법 아이템', {all:'전체', invested:'투자', staff:'지팡이', wand:'완드', rune:'룬'}],
    adventure: ['모험', {all:'전체', weapon:'무기', armor:'갑옷', shield:'방패', consumable:'소모품', gear:'장비'}],   // 마스터에게만 보인다
  };
  const combatFilters = {
    weapon: {all:'전체',simple:'단순',martial:'군용',advanced:'특수',unarmed:'비무장',proficient:'숙련 보유'},
    armor: {all:'전체',light:'경장',medium:'중장',heavy:'중량',unarmored:'비무장'},
    shield: {},
    rune: {all:'전체',base:'기본 룬',property:'속성 룬'},
  };
  let category, sub, catalog, catalogOwn, condition, combatType, recipe, runeFor = null;   // catalogOwn = 목록을 만들 때의 신격 선호 무기
  const button = PFUI.button;
  function resetSelection(keepScroll = false) {
    options.querySelector('.mobile-choice')?.remove();
    const prev = options.querySelector('.selected');
    prev?.classList.remove('selected');
    prev?.setAttribute('aria-expanded','false');
    for (const b of footer.querySelectorAll('.gear-action')) b.disabled = true;
    condition = modalSelected = null;
    detail.replaceChildren();
    if (!keepScroll) options.scrollTop = detail.scrollTop = 0;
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
    PickerTools.open('condition',render);
    const apply = button('적용', () => {
      if (!condition || condition.auto) return;
      const c = condition;
      closeModal();
      if (c.valued) stepCardCondition(c.name, 1);
      else if (!state.conditions[c.name]) toggleCardCondition(c.name);
    });
    apply.id = 'pc-apply';
    footer.replaceChildren(apply, button('취소',closeModal));
    render();
    if (id) {
      const selected = Array.from(options.children).find(row=>row.dataset.condition === id);
      selected?.click();
      selected?.scrollIntoView({block:'nearest'});
    }
    if (!mobile()) search.focus();
  }
  function renderConditions(q) {
    const rows = PickerTools.run(CONDITIONS_DATA.filter(c => c.id !== 'broken' &&
      (!c.class_only || c.class_only === state.selectedClass?.id) &&
      PickerTools.match(c,q)));
    for (const c of rows) {
      const value = Number(state.conditions[c.name] || 0);
      const row = button(c.name, () => {
        if (!select(row,c.en)) return;
        condition = c;
        const heading = document.createElement('h3');
        heading.textContent = c.name + ' ' + c.en;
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
    const gmRunes = PFAdventure.runes();
    const runeIds = new Set([...runes,...gmRunes].map(r=>r.id));
    const entries = [];
    const adventure = new Set(PFAdventure.items());
    for (const item of [...PF2eEquip.list(),...adventure]) {
      const adv = adventure.has(item);
      if (runeIds.has(item.slug)) continue;
      if (['weapon','armor','shield'].includes(item.type)) {
        entries.push({item,adv,group:'combat',kind:item.type,training:PF2eData.ref('equipment',item.slug)?.system?.category});
        continue;
      }
      const traits = item.traits;
      let group = 'gear', kind = 'adventure';
      if (item.type === 'ammo') kind = 'ammo';
      else if (item.type === 'treasure') kind = 'misc';
      else if (item.type === 'consumable') group = 'consumable';
      else if (traits.some(t=>['magical','arcane','occult','divine','primal','invested'].includes(t))) group = 'magic';
      else if (traits.some(t=>t.startsWith('attached'))) kind = 'attachment';
      entries.push({item,adv,group,kind});
    }
    for (const r of [...runes,...gmRunes]) entries.push({item:r,adv:gmRunes.includes(r),group:'magic',kind:'rune'});
    const staff = entries.find(e=>e.item.slug === 'staff');   // 담을 주문을 직접 고르는 지팡이
    if (staff) entries.push({...staff,item:{...staff.item,slug:GearUses.BLANK,name_ko:'빈 지팡이',name_en:'Staff (Blank)',price:'—',traits:['magical','staff',...staff.item.traits]}});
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
    showCurrent();
  }
  function renderGear(q) {
    if (!catalog) {
      if (catalogFailed) options.append('장비 목록을 불러오지 못했습니다.',button('다시 불러오기',loadCatalog,'btn gear-search-reset'));
      else options.textContent = '장비 목록을 불러오는 중…';
      return;
    }
    const query = PF2eEquip.searchKey(q);
    const rows = document.createDocumentFragment(), hit = new Map();
    // 새겨 둔 룬이 내 목록에 없을 때(마스터가 새긴 모험의 룬, 공개하지 않은 책의 룬)도 그 룬은 보여 준다
    const own = runeFor?.own && !catalog.some(e => e.kind === 'rune' && e.item.id === runeFor.current) ? [{item:runeFor.own,group:'magic',kind:'rune'}] : [];
    for (const e of [...own,...catalog]) {
      const {item,adv,group,kind,training} = e;
      if (recipe && adv) continue;
      if (recipe && (item.type === 'kit' || item.type === 'treasure' || item.slug === GearUses.BLANK)) continue;
      // 무기에 새기는 룬도 무기 부착물에서 찾을 수 있다.
      const weaponRune = category === 'gear' && sub === 'attachment' && kind === 'rune' && item.attachTo === 'weapon';
      if (runeFor) {
        if (kind !== 'rune' || item.attachTo !== runeFor.attach || (item.id !== runeFor.current && runeFor.taken.includes(item.id))) continue;
        if (sub !== 'all' && (sub === 'property') !== (item.runeType === 'property')) continue;
      } else if (combatType) {
        if (kind !== combatType || training?.endsWith('-barding')) continue;
        if (category !== 'all' && (category === 'magic') !== item.traits.includes('magical')) continue;
        if (sub === 'proficient') {
          if (Number(el('prof-weapon-' + training)?.value || 0) < 2) continue;
        } else if (sub && sub !== 'all' && training !== sub) continue;
      } else if (category === 'adventure') {
        if (!adv || (sub !== 'all' && kind !== sub && group !== sub && !(sub === 'gear' && group === 'magic'))) continue;
      } else {
        // 지팡이는 무기지만 마법 아이템에서도 찾을 수 있다
        const staff = category === 'magic' && (!sub || sub === 'all' || sub === 'staff') && kind === 'weapon' && item.traits.includes('staff');
        if (!weaponRune && !staff && category !== 'all' && group !== category) continue;
        if (!weaponRune && sub && sub !== 'all' && kind !== sub && !item.traits?.includes(sub)) continue;
      }
      if (!PF2eEquip.matchesSearch(item,query)) continue;
      hit.set(item,e);
    }
    // 묶음: 현재 선택(새겨 둔 룬), 고를 수 있는 것, 모험용. 정렬은 저마다 묶음 안에서만 바뀐다. 묶을 것이 없으면 머리말도 없다
    const sorted = PickerTools.run([...hit.keys()]), isNow = i => !!runeFor?.current && i.id === runeFor.current, isAdv = i => !!hit.get(i).adv;
    const now = sorted.filter(isNow), adv = sorted.filter(i => !isNow(i) && isAdv(i)), rest = sorted.filter(i => !isNow(i) && !isAdv(i));
    const head = new Map();
    if (now.length) head.set(now[0],_PIN_NOW);
    if (rest.length && (now.length || adv.length)) head.set(rest[0],runeFor ? '고를 수 있는 룬' : '고를 수 있는 아이템');
    if (adv.length && category !== 'adventure') head.set(adv[0],PFAdventure.LABEL);
    for (const item of [...now,...rest,...adv]) {
      const {group,kind} = hit.get(item);
      if (head.has(item)) rows.append(document.createRange().createContextualFragment(_pinHeader(head.get(item))));
      const row = button(item.name_ko || item.name_en, () => {
        if (!select(row,item.name_en || item.name_ko)) return;
        const entry = item.slug === GearUses.BLANK ? GearUses.blankStaff() : kind === 'rune' ? item : PF2eEquip.toLegacy(PF2eData.ref('equipment',item.slug));
        if (item.type === 'kit') entry.bulk = kitContents(entry)?.bulk ?? entry.bulk;
        modalSelected = entry;
        showEquipDetail(entry);
        if (group === 'combat' && !combatType && !recipe) {
          const note = document.createElement('p');
          note.className = 'gear-destination';
          note.textContent = kind === 'weapon'
            ? '획득 후 '+(mobile()?'공격':'무기')+' 탭에 표시됩니다.'
            : '획득 후 방어 탭의 여벌 갑옷과 방패에서 장착할 수 있습니다.';
          detail.querySelector('.modal-detail-title').after(note);
        }
        detail.prepend(detail.querySelector('.equip-give-buy'));
        if (item.type === 'kit') detail.querySelector('.equip-give-buy label')?.remove();
        if (item.level > 0) detail.querySelector('.modal-detail-title').append(level.cloneNode(true));
        expand(row);
      },'opt-row');
      row.dataset.gear = item.slug || item.id;
      const label = document.createElement('span');
      label.className = 'opt-row-name ' + rarClass('equipment',item);
      label.textContent = row.textContent;
      const real = PFAdventure.trueName(item);
      if (real) { const t = document.createElement('small'); t.className = 'gm-true-row'; t.textContent = real; label.append(' ',t); }
      row.replaceChildren(iconNode('equipment',{...item,id:item.slug || item.id}),label);
      // 오른쪽에 값과 아이템 레벨. 0레벨은 적지 않는다.
      const price = document.createElement('span'), level = document.createElement('span');
      price.className = 'gear-price';
      if (item.price && item.price !== '—') price.innerHTML = priceWithIcons(item.price, 16);
      level.className = 'gear-level';
      level.textContent = item.level + '레벨';
      row.append(price);
      if (item.level > 0) row.append(level);
      rows.append(row);
    }
    options.append(rows);
    if (!options.childElementCount && query && (category !== 'all' || (sub && sub !== 'all') || PickerTools.active())) {
      const reset = button('전체에서 다시 검색',()=>{
        PickerTools.reset();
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
    if (type !== 'rune') runeFor = null;
    combatType = type;
    recipe = false;
    bindBody();
    overlay.classList.add('pc-gear-picker');
    const tabs = el('gear-cat-tabs');
    tabs.replaceChildren();
    const sections = runeFor ? {all:['전체']} : combatType ? {standard:['표준'],magic:['마법'],custom:['사용자 지정'],all:['전체']} : groups;
    for (const [id,[title]] of Object.entries(sections)) {
      if (id === 'adventure' && !PFAdventure.items().length) continue;
      if (id === 'custom') { tabs.append(button(title,custom,'equip-tab')); continue; }
      const tab = button(title,()=>choose(id),'equip-tab');
      tab.dataset.cat = id;
      tabs.append(tab);
    }
    if (!combatType) tabs.append(button('사용자 지정',custom,'equip-tab'));
    el('equip-subtabs').style.display='';
    const coins=el('modal-currency');
    footer.replaceChildren(button('취소',closeModal));
    if (runeFor) {
      modalType = 'rune-pick';
      const title = el('modal-title').textContent = runeFor.title;
      tabs.replaceChildren();
      if (runeFor.own) footer.prepend(button('해제',()=>engrave(true),'btn ps-clear'));
      if (mobile()) footer.append(button(runeLabel(),()=>engrave(),'btn gear-action'));
      else footer.append(footTitle(title));
    } else if (mobile()) {
      footer.append(button('획득',equipBrowseGive,'btn gear-action'),button('구매',equipBrowseBuy,'btn gear-action'),coins);
    } else {
      footer.append(button('사용자 지정',custom),coins);
      if (combatType) footer.append(footTitle(el('modal-title').textContent));
    }
    if (!runeFor) for (const [unit,label] of Object.entries({pp:'백금화',gp:'금화',sp:'은화',cp:'동화'})) {
      const value = el('mc-'+unit);
      value.parentNode.dataset.label = label;
    }
    // 장비 탭에서 처음 검색할 때는 무기, 갑옷, 방패를 포함한다.
    PickerTools.open('gear',render); search.placeholder = '이름, 종류와 특성 검색';
    choose(combatType && !runeFor ? 'standard' : 'all');
    if (!catalog || catalogOwn !== deityWeaponSlug()) loadCatalog();
    showCurrent();
    if (!mobile()) search.focus();
  }
  // 무기, 갑옷, 방패에 새길 룬 고르기. o = {title, attach, current, taken, done(룬 또는 null)}
  function pickRune(o) {
    runeFor = o;
    openEquipBrowse('rune');
  }
  const runeLabel = () => runeFor && !overlay.classList.contains('hidden') && modalType === 'rune-pick' ? (runeFor.own ? '바꾸기' : '추가') : '';
  function engrave(off) {
    if (!runeFor || (!off && !modalSelected)) return;
    const {done} = runeFor, pick = off ? null : modalSelected;
    closeModal();
    runeFor = null;
    done(pick);
  }
  function showCurrent() {          // 바꿀 때는 지금 룬을 고른 채로 연다
    if (!runeFor?.current || modalSelected) return;
    const row = options.querySelector(`[data-gear="${runeFor.current}"]`);
    row?.click();
    row?.scrollIntoView({block:'nearest'});
  }
  function footTitle(text) {   // PC 창에는 제목 줄이 없어 아래쪽에 적는다
    const title = document.createElement('b');
    title.className = 'gear-recipe-title';
    title.textContent = text;
    return title;
  }
  // 제조법 추가: 장비 추가와 같은 창. 받거나 사는 대신 제조법으로 기록한다.
  function recipes() {
    recipe = true;
    modalType = 'formula-pick';
    for (const b of el('gear-cat-tabs').querySelectorAll('button:not([data-cat])')) b.remove();
    footer.replaceChildren(button('취소',closeModal));
    if (mobile()) footer.append(button('제조법 기록',()=>recordFormula(modalSelected?.name_ko || modalSelected?.name),'btn gear-action'));
    else {
      footer.append(footTitle('제조법 추가'));
    }
    render();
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
    line('h1', (el('f-name').value || '캐릭터')+': 장비');
    line('p', Array.from(document.querySelectorAll('.currency-chip'),c=>c.title+' '+c.querySelector('input').value).join(', '));
    line('p','총 부피 '+el('bulk-total').textContent+'   /   과적 기준 '+el('bulk-max').textContent+'   /   한계 '+el('bulk-limit').textContent);
    const items = (name, list) => {
      line('h2',name);
      for (const it of list) line('div',it.name+' × '+(it.qty || 1)+'     부피 '+(it.bulk || '—'));
    };
    items('기본 소지품',state.equip.filter(e=>!['weapon-shield','armor'].includes(_getInvCat(e)) && !(e._isRune && e._attachedTo != null)));
    for (const c of state.containers || []) items(c.name,c.items);
    if (state.formulas?.length) {
      line('h2','제조법');
      for (const f of state.formulas) line('div',f.name+', '+(_formulaItem(f.name)?.level ?? f.level)+'레벨');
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
  return {open, pickRune, engrave, runeLabel, recipes, conditions, render, print, receiveKit};
})();
