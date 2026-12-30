// PC와 모바일이 공유하는 보기와 명령. 보유 항목과 선택값은 시트의 공용 상태를 읽는다.
const DesktopSheet = (() => {
  const el = id => document.getElementById(id);
  function node(tag, cls, label) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (label != null) n.textContent = label;
    return n;
  }
  const groups = {feat:'클래스',skill:'기술',gear:'장비',basic:'기본',exploration:'탐험',downtime:'막간'};
  const costs = [['free','자유 행동'],['reaction','반응'],['1','1행동'],['2','2행동'],['3','3행동'],['activity','활동']];
  const query = el('action-search'), reset = el('reset-actions');
  const scopes = [['names','이름'],['all','이름과 설명'],['traits','특성']].map(([id,label]) => {
    const b = PFUI.button(label,()=>{ setScope(id); filterActions(); },'chip-sel');
    b.dataset.scope = id;
    return b;
  });
  let scopeId;
  function setScope(id) {
    scopeId = id;
    for (const b of scopes) { b.classList.toggle('active',b.dataset.scope===id); b.setAttribute('aria-pressed',String(b.dataset.scope===id)); }
  }
  setScope('names');
  el('action-scope').append(...scopes);
  function checks(id, choices) {
    for (const [value,name] of choices) {
      const label = node('label');
      const box = node('input');
      box.type = 'checkbox';
      box.value = value;
      box.checked = true;
      box.setAttribute('aria-label',name);
      label.title = name;
      const caption = node('span','',name);
      if (id === 'pc-action-costs' && value !== 'activity') caption.innerHTML = getActionIcons(value);
      label.append(box,caption);
      el(id).append(label);
    }
  }
  checks('pc-action-groups',Object.entries(groups));
  checks('pc-action-costs',costs);
  const normalize = str => String(str || '').normalize('NFC').toLowerCase().replace(/\s+/g,'');
  const plain = s => String(s || '').replace(/<[^>]+>/g,' ');
  const openRows = new Set();
  let entries = [];
  function category(a) {
    if (a.cat === 'gear') return 'gear';
    if (isGrantedAction(a) || a.cat === 'feat') return 'feat';
    if (a.cat === 'activity') return a.cat_label === '탐험 활동' ? 'exploration':'downtime';
    if (a.cat === 'skill' || a.req_skill) return 'skill';
    return 'basic';
  }
  function gearActions() {
    const result = [];
    for (const item of state.equip || []) {
      const d = item._data;
      if (!d?.id || item._broken || item.qty === 0) continue;
      // 획득한 물품에서 실제 활성화 문구가 있는 경우만 행동 목록에 편입한다.
      const text = d.desc || d._desc || '';
      const activate = text.match(/<strong>\s*(?:Activate|활성화|활성)[^<]*<\/strong>\s*([^<]*)(?:<span class="action-glyph">([^<]*)<\/span>)?/i);
      if (!activate) continue;
      const glyph = activate[2];
      const cost = ({A:'1',D:'2',T:'3',F:'free',R:'reaction',1:'1',2:'2',3:'3'})[glyph] || 'activity';
      result.push({id:'gear-'+d.id,cat:'gear',name_ko:d.name_ko || item.name,name_en:d.name_en,cost,
        traits:d.traits || [],gear:true,summary:text});
    }
    return result;
  }
  function actions(list) {
    const unique = new Map();
    for (const a of [...list,...gearActions()]) {
      const group = category(a);
      const cost = ['free','reaction','1','2','3'].includes(a.cost) ? a.cost : 'activity';
      const key = [a.gear?'item':'action', normalize(a.name_en || a.name_ko), cost, a.req_skill || ''].join('|');
      if (unique.has(key)) continue;
      const skill = SKILLS.find(s=>s.id===a.req_skill);
      const label = skill ? '기술 ('+skill.name+')' : groups[group];
      const desc = _stripTraitLine(a._fvttDesc || a.summary || '');
      const names = normalize([a.name_ko,a.name_en,skill?.name].join(' '));
      const traits = normalize((a.traits || []).join(' '));
      unique.set(key,{a,key,group,cost,label,desc,names,traits,all:names+traits+normalize(plain(desc))});
    }
    entries = [...unique.values()].sort((x,y)=>String(x.a.name_ko).localeCompare(y.a.name_ko,'ko'));
    for (const key of openRows) if (!unique.has(key)) openRows.delete(key);
    filterActions();
  }
  function filterActions() {
    const checked = new Set([...el('action-tools').querySelectorAll('input:checked')].map(b=>b.value));
    const q = normalize(query.value);
    reset.hidden = !q && scopeId==='names' && checked.size===12;
    const frag = document.createDocumentFragment();
    for (const entry of entries) {
      const {a,key,group,cost,label,desc} = entry;
      if (!checked.has(group) || !checked.has(cost) || (q && !entry[scopeId].includes(q))) continue;
      const card = node('details','pc-action');
      card.dataset.category=group;
      card.dataset.cost=cost;
      const head = node('summary');
      const title = node('span','action-label',a.name_ko || a.name_en);
      const glyph = node('span','action-icon');
      if (cost!=='activity') glyph.innerHTML=getActionIcons(cost);
      if (_isNarrowLayout()) {
        if (a.req_skill && label.includes('(')) title.append(' '+label.slice(label.indexOf('(')));
        head.append(title,glyph);
      } else head.append(title,glyph,node('span','action-kind',label));
      const body = node('div','action-description');
      const addDetail = ()=>{
        if (body.childNodes.length) return;
        if (a.name_en && a.name_en!==a.name_ko) body.append(node('small','action-english',a.name_en));
        for (const t of a.traits || []) body.append(node('span','trait-tag',t));
        const text = node('div','cfb-desc');
        if (a.gear) {
          // 장비 정보는 저장 파일에서 왔을 수 있으므로 임의 HTML을 삽입하지 않는다.
          text.textContent = plain(desc).trim().replace(/^Activate\s+[ADTRF123]\s*/i,'활성화 ');
        } else text.innerHTML = resolveDescRefs(desc);
        if (!text.textContent.trim()) text.textContent = '상세 설명이 없습니다.';
        body.append(text);
      };
      card.append(head,body);
      if (openRows.has(key)) { addDetail(); card.open = true; }
      card.ontoggle = ()=>{
        if (!card.isConnected) return;
        if (card.open) { addDetail(); openRows.add(key); }
        else openRows.delete(key);
      };
      frag.append(card);
    }
    if (!frag.childNodes.length) frag.append(node('p','action-empty','조건에 맞는 행동이 없습니다.'));
    el('actions-content').replaceChildren(frag);
  }
  query.oninput = filterActions;
  el('action-tools').onchange = e=>{ if (e.target!==query) filterActions(); };
  reset.onclick = ()=>{
    for (const b of el('action-tools').querySelectorAll('input[type=checkbox]')) b.checked = true;
    query.value = '';
    setScope('names');
    filterActions();
  };

  function pending() {
    const host = el('feat-pending');
    host.replaceChildren();
    const plan = getGrowthTable(state.selectedClass);
    let count = 0;
    for(let lv=1;lv<=getLevel();lv++) {
      const at = plan[lv], g = state.growth?.[lv] || {};
      if (!at) continue;
      if (at.boosts) {
        const left = at.boosts-(state.boosts['lv'+lv] || []).filter(Boolean).length;
        if (left>0) host.append(node('div','',lv+'레벨 능력치 증강 '+left+'개를 선택하지 않았습니다.'));
      }
      for (const f of ['ancestryFeat','classFeat','generalFeat','skillFeat']) {
        if ((f==='ancestryFeat' && !state.selectedAncestry) || (f==='classFeat' && !state.selectedClass)) continue;
        if (at[f] && !g[f]) count++;
      }
    }
    if (count) host.append(node('div','','현재 레벨까지 빌드에서 선택하지 않은 재주가 '+count+'개 있습니다.'));
  }
  function print(kind) {
    const sections = {weapons:['무기','#weapons-list'], defense:['방어','#armor-card,#shield-card,#spare-defense'],
      choices:['재주','#feat-choices'],features:['특성','#feat-features'],actions:['행동','#actions-content']};
    const [name,selector] = sections[kind];
    el('sheet-paper')?.remove();
    const paper = node('article');
    paper.id='sheet-paper';
    paper.append(node('h1','',[el('f-name').value,name].filter(Boolean).join(', ')));
    for (const src of document.querySelectorAll(selector)) {
      const copy = src.cloneNode(true);
      copy.querySelectorAll('button,input,select,img,pf-icon,.mobile-only,.feat-traits-row:empty,.teml-c:not(.on)').forEach(n=>n.remove());
      for (const n of copy.querySelectorAll('.feat-detail,.feat-src,.feat-traits-row')) n.style.setProperty('display','block','important');
      for (const n of [copy,...copy.querySelectorAll('[id]')]) n.removeAttribute('id');
      paper.append(copy);
    }
    document.body.append(paper);
    window.addEventListener('afterprint',()=>paper.remove(),{once:true});
    window.print();
  }
  async function clearPhoto() {
    if (!state.portrait || !await PFUI.confirm({ title: '초상화 삭제', text: '이 캐릭터의 초상화를 삭제할까요?', ok: '삭제', danger: true })) return;
    state.portrait=null;
    renderPortrait();
    save();
  }
  const featKinds = {ancestry:'혈통',class:'클래스',skill:'기술',general:'일반'};
  const featIcons = {ancestry:'branch',class:'sword',skill:'book',general:'tool'};
  function future(table,level) {
    const host = el('future-plan');
    host.replaceChildren();
    if (!state.selectedClass || level>=20) return;
    const fragment = document.createDocumentFragment();
    for (let lv = Math.max(2,level+1); lv<=20; lv++) {
      const at = table[lv];
      if (!at) continue;
      const section = node('section');
      section.dataset.level=lv;
      section.append(node('div','growth-level-header future-level',lv+'레벨 계획'));
      const gears = (at.boosts ? growthBoostGear(lv,at.boosts) : '')+(at.skillIncrease ? growthSkillGear(lv) : '');
      if (gears) {
        const line = node('div','growth-gear-row');
        line.innerHTML = gears;
        section.append(line);
      }
      for (const [type,title] of Object.entries(featKinds)) {
        const key = type+'Feat';
        if (!at[key] || (type==='ancestry' && !state.selectedAncestry)) continue;
        const chosen = state.growth?.[lv]?.[key];
        const planned = state.plannedFeats?.[lv]?.[key];
        const row = node('div','growth-slot'+(chosen || planned?' filled':''));
        const icon = node('span','growth-slot-icon');
        icon.append(PFUI.iconNode(featIcons[type]));
        const field = node('button','growth-slot-body');
        field.type='button';
        field.append(node('span','growth-slot-label',title+' 재주'),node('span','growth-slot-value',chosen || planned?.name?.split(' (')[0] || '선택 안 됨'));
        field.disabled=!!chosen;
        field.title=chosen?'이미 선택한 재주입니다. 해당 레벨에서 수정하세요.':'현재 능력치에는 반영되지 않습니다. 해당 레벨에서 확정하세요.';
        field.onclick=()=>growthPickFeat(lv,key,type);
        row.append(icon,field);
        if (planned && !chosen) {
          const clear = node('button','spell-del');
          clear.setAttribute('aria-label','계획 지우기');
          clear.append(PFUI.iconNode('close'));
          clear.onclick=()=>clearPlan(lv,key);
          row.append(clear);
        }
        section.append(row);
      }
      fragment.append(section);
    }
    host.append(fragment);
  }
  function clearPlan(lv,key) {
    if (!state.plannedFeats?.[lv]) return;
    delete state.plannedFeats[lv][key];
    renderGrowthPlan();
    save();
  }

  el('char-portrait').onkeydown = e=>{
    if (e.key==='Enter' || e.key===' ') { e.preventDefault(); onPickPortrait(); }
  };
  el('language-list').onclick = e=>{
    if (!_isNarrowLayout() && !e.target.closest('.spell-del')) addLanguage();
  };
  return {pending,actions,print,clearPhoto,future,clearPlan};
})();
