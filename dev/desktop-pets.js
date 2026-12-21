// PC 동료. 빌드에서 파생한 값은 매번 다시 계산하고, 편집한 값만 캐릭터별로 보관한다.
const DesktopPets = (() => {
  const host = document.getElementById('pc-pets');
  const dialog = document.createElement('dialog');
  dialog.id = 'pet-window';
  document.body.append(dialog);
  let selected = '';
  const reset = () => { selected=''; dialog.close(); host.replaceChildren(); };
  const stats = {str:'근력',dex:'민첩',con:'건강',int:'지능',wis:'지혜',cha:'매력'};
  const saves = {fort:'인내',ref:'반사',will:'의지',perc:'지각'};
  const steps = {fly:'비행',climb:'등반',swim:'수영',burrow:'굴착'};
  const signed = x => Number(x)>=0?'+'+x:String(x);
  const esc = x => String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const num = x => parseInt(x,10)||0;
  const val = k => num(document.getElementById('val-'+k)?.textContent);
  const node = (tag,cls,text) => {
    const n=document.createElement(tag);
    n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  };
  function btn(text,fn,cls='sheet-command'){
    const b=node('button',cls,text);
    b.type='button';b.onclick=fn;
    return b;
  }
  function windowFor(title,body,accept,label='확인',other){
    const h=node('h2','',title), foot=node('footer','');
    if(other)foot.append(other);
    foot.append(btn(accept?'취소':'닫기',()=>dialog.close()));
    if(accept)foot.append(btn(label,()=>{if(accept()!==false)dialog.close()},'sheet-command accept'));
    dialog.replaceChildren(h,body,foot);
    if(!dialog.open)dialog.showModal();
    body.scrollTop=0;
  }
  function choose(title,options,current,apply){
    _openChoicePicker({title,options,current,search:options.length>5,onSelect:id=>{
      closeModal();apply(id);
    }});
  }
  function field(parent,label,value,type='text'){
    const row=node('label','pet-field',label),n=node('input','');
    n.type=type;n.value=value??'';row.append(n);parent.append(row);return n;
  }
  function roster(){
    const lv=getLevel(),cls=state.selectedClass?.id;
    const sub=cls&&state.selectedSubclass?.class_id===cls ? state.selectedSubclass.id:'';
    const feats=Object.values(state.feats||{}).flat().filter(x=>x && (!x.level||x.level<=lv)).map(featSlug);
    const has=(...ids)=>ids.some(id=>feats.includes(id));
    const animal=sub==='order-animal'||has('animal-companion','animal-companion-ranger','animal-order','faithful-steed','cavalier-dedication');
    const familiar=cls==='witch'||sub==='order-leaf'||has('familiar','familiar-witch','leshy-familiar','familiar-master-dedication','alchemical-familiar','rat-familiar','improved-familiar-attunement');
    const count=Math.min(4,Number(animal)+Number(has('beastmaster-dedication'))+feats.filter(f=>f==='additional-companion').length);
    const pets=[];
    const legacy=(state.pets||[]).map((p,i)=>({p,i,key:'saved-'+i,kind:p.isFamiliar?'familiar':p.companionId?'animal':'custom'}));
    function grant(kind,key,defaults){
      // 0.366 이전 수동 동료가 있으면 동일한 종류의 첫 슬롯에서 그대로 연다.
      const old=legacy.find(v=>v.kind===kind&&!v.used);
      if(old&&!state.petSheets?.[key]){old.used=true;pets.push(old);return;}
      pets.push({key,kind,p:state.petSheets?.[key]||defaults});
    }
    for(let i=0;i<count;i++)grant('animal','animal-'+i,{companionId:i===0&&has('faithful-steed','cavalier-dedication')?'horse':'badger'});
    if(familiar)grant('familiar','familiar',{isFamiliar:true});
    if(has('pet')&&!familiar)grant('pet','pet',{});
    return pets.concat(legacy.filter(x=>!x.used)).map(v=>derive(v,has,lv,cls));
  }
  function derive(v,has,lv,cls){
    const {p,kind}=v, fam=kind==='familiar'||kind==='pet';
    const c=kind==='animal'&&COMPANION_DB.find(d=>d.id===p.companionId);
    const d={...p,attacks:p.attacks||[],speeds:{...p.speeds}};
    let max=p.hp?.max||0;
    if(c){
      const advanced=has('incredible-companion-ranger','incredible-companion-druid','incredible-beastmaster-companion');
      const mature=advanced||has('mature-animal-companion-ranger','mature-animal-companion-druid','mature-beastmaster-companion');
      const savage=advanced&&p.growth==='savage';
      const rank=mature?4:2;
      const step=Number(mature)+Number(advanced);
      const size=['극소형','소형','중형','대형'];
      const title=advanced?(savage?'사나운':'날렵한'):mature?'성숙한':'어린';
      Object.assign(d,c,{advanced,mature,savage,category:title+' '+c.name_ko});
      d.size=size[Math.min(3,size.indexOf(c.size)+Number(mature)+Number(savage))]||c.size;
      d.str+=step+Number(savage); d.dex+=step+Number(advanced&&!savage); d.con+=step; d.wis+=step;
      max=c.hp+(6+d.con)*lv;
      const bd=p.bardingBroken?null:p.bardingData;
      d.ac=10+lv+2+Math.min(d.dex,bd?.dex??99)+(bd?.ac||0);
      d.speed=Math.max(0,c.speed+(bd?.speed||0));
      d.check=bd?.check||0;
      d.fort=d.con+lv+rank; d.ref=d.dex+lv+rank; d.will=d.perc=d.wis+lv+rank;
      d.attacks=c.attacks.map(a=>{
        const [dice,type]=a.dmg.split(' ');
        const hit=lv+2+(a.traits.includes('기교')?Math.max(d.dex,d.str):d.str);
        const extra=d.str+(advanced?(savage?3:2):0);
        return {...a,hit,dmg:(mature?dice.replace(/^1d/,'2d'):dice)+(extra?signed(extra):''),type:({P:'관통',S:'참격',B:'타격'})[type]};
      });
    }else if(fam){
      const f={isFamiliar:true};
      _syncFamiliarDerived(f);
      d.locked=kind==='pet'?[]:[f.patronAbility,...f.featGrantedAbilities].filter(Boolean);
      // 후원자를 아직 정하지 않아도 마녀의 고유 능력 1칸은 자유 선택에 쓰지 않는다.
      d.limit=kind==='pet'?2:Math.max(0,_familiarFreeMax(f)-Number(cls==='witch'&&!f.patronAbility))+(has('enhanced-familiar')?2:0);
      const ids=(p.familiarAbilities||[]).slice(0,d.limit).concat(d.locked.map(x=>x.slug));
      d.category=kind==='pet'?'반려동물':'사역마';
      max=(ids.includes('tough')?7:5)*lv;
      d.size='극소형';d.speed=ids.includes('fast')||ids.includes('fast-movement')?40:25;
      d.speeds={};
      for(const [id,k,n] of [['flier','fly',25],['climber','climb',25],['burrower','burrow',5],['amphibious','swim',d.speed],['swimmer','swim',25]])if(ids.includes(id))d.speeds[k]=n;
      d.senses=[ids.includes('darkvision')?'암시야':'저광 시야',ids.includes('scent')?'후각(부정확 30피트)':'',ids.includes('echolocation')?'반향정위 20피트':''].filter(Boolean).join(', ');
      for(const k of ['ac','fort','ref','will'])d[k]=val(k);
      d.perc=lv+Math.max(3,getMod(getClassKeyAttr()||'cha'));
    }
    d.title=p.name||d.category||p.type||'동료';
    const cond=id=>num(p.conditions?.[CONDITIONS_DATA.find(x=>x.id===id)?.name]);
    const fear=Math.max(cond('frightened'),cond('sickened'));
    const penalty=k=>Math.max(fear,cond(({dex:'clumsy',str:'enfeebled',wis:'stupefied',cha:'stupefied',int:'stupefied',con:'drained'})[k]));
    d.ac=num(d.ac)-penalty('dex')-(cond('off-guard')||cond('prone')?2:0);
    for(const [k,attr] of Object.entries({fort:'con',ref:'dex',will:'wis',perc:'wis'}))d[k]=num(d[k])-penalty(attr);
    const bonus=k=>(p.buffs||[]).filter(x=>x.target===k).reduce((sum,x)=>sum+num(x.value),0);
    d.ac+=bonus('ac');d.perc+=bonus('perc');
    for(const k of ['fort','ref','will'])d[k]+=bonus('saves');
    d.attacks=d.attacks.map(a=>({...a,hit:num(a.hit)+bonus('hit')-penalty(a.traits?.includes('기교')&&d.dex>d.str?'dex':'str')}));
    d.skills=SKILLS.map(s=>{
      let trained=['acrobatics','athletics'].includes(s.id)||s.name===d.skill;
      const extra=d.mature&&['intimidation','stealth','survival'].includes(s.id);
      const expert=(extra&&trained)||(d.advanced&&s.id===(d.savage?'athletics':'acrobatics'));
      const prof=p.skills?.[s.id]!=null?rankBonus(num(p.skills[s.id]),lv):fam?lv:expert?lv+4:trained||extra?lv+2:0;
      const mod=fam?(['acrobatics','stealth'].includes(s.id)?d.perc-lv-bonus('perc')+penalty('wis'):0):num(d[s.attr]);
      const adj=(['dex','str'].includes(s.attr)?d.check||0:0)-penalty(s.attr)+bonus('skills');
      return {...s,prof,mod,adj,total:mod+prof+adj};
    });
    d.hp={max,cur:Math.max(0,Math.min(max,max-(p.damage??(p.hp?Math.max(0,p.hp.max-p.hp.cur):0)))),temp:p.hp?.temp||0};
    d.move=[d.speed+'피트',...Object.entries(d.speeds||{}).map(([k,n])=>(steps[k]||k)+' '+n+'피트')].join(', ');
    return {...v,d,fam,c,has,lv,cls};
  }
  function commit(v,patch,refresh=true){
    Object.assign(v.p,patch);
    if(v.i==null)(state.petSheets||={})[v.key]=v.p;
    if(refresh)render();
    save();
  }
  function edit(v){
    const {p,d,c,fam}=v;
    const body=node('div','pet-form');
    const name=field(body,'이름',p.name);
    name.placeholder=d.category||'동료 이름';
    let id=p.companionId,growth=d.savage?'savage':'nimble';
    let form;
    if(c){
      const options=node('div','pet-species'),preview=node('div','pet-preview');
      const list=node('div','pet-listing'),filter=field(body,'종류 검색','');
      filter.placeholder='한글 또는 영문';
      if(d.advanced){
        const group=node('div','pet-pair');
        for(const [value,label] of [['nimble','날렵함'],['savage','사나움']]){
          const b=btn(label,()=>{growth=value;show();for(const x of group.children)x.setAttribute('aria-pressed',x===b)});
          b.setAttribute('aria-pressed',growth===value);group.append(b);
        }
        body.append(group);
      }
      function show(){
        const current=COMPANION_DB.find(x=>x.id===id);
        const previewPet=derive({kind:v.kind,p:{...p,companionId:id,growth}},v.has,v.lv,v.cls).d;
        name.placeholder=previewPet.category;
        list.replaceChildren();
        for(const x of COMPANION_DB){
          if(!(x.name_ko+' '+x.name_en).toLowerCase().includes(filter.value.trim().toLowerCase()))continue;
          const b=btn(x.name_ko,()=>{id=x.id;show()},'pet-choice');
          b.dataset.species=x.id;b.setAttribute('aria-pressed',id===x.id);list.append(b);
        }
        if(!list.childElementCount)list.append(node('p','','검색 결과가 없습니다.'));
        preview.replaceChildren(node('h3','',current.name_ko+' · '+current.name_en),
          node('p','',previewPet.category+' · '+previewPet.size+' · '+current.skill),
          node('p','','AC '+previewPet.ac+' · 최대 HP '+previewPet.hp.max+' · '+previewPet.move),
          node('p','',attrLine(previewPet)),
          node('p','',previewPet.attacks.map(x=>x.name+' '+x.dmg+' '+x.type).join(' / ')),
          node('p','',current.senses),node('b','','지원 혜택'),node('p','',current.support));
      }
      filter.oninput=show;show();options.append(list,preview);body.append(options);
    }else if(fam)form=field(body,'외형',p.familiarForm);
    else if(v.i!=null){editPet(v.i);return;}
    const remove=v.i!=null?btn('직접 등록한 동료 삭제',()=>{dialog.close();removePet(v.i)}):null;
    windowFor('동료 편집',body,()=>{
      const patch={name:name.value.trim()};
      if(c)Object.assign(patch,{companionId:id,type:COMPANION_DB.find(x=>x.id===id).name_ko,growth});
      if(form)patch.familiarForm=form.value;
      commit(v,patch);
    },'확인',remove);
    body.querySelector('[data-species][aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }
  function hpWindow(v){
    const {hp}=v.d,body=node('div','pet-form');
    const current=field(body,'현재 HP / '+hp.max,hp.cur,'number'),temp=field(body,'임시 HP',hp.temp,'number');
    const amount=field(body,'피해 또는 회복량','','number');
    for(const n of [current,temp,amount])n.min=0;
    current.max=hp.max;
    function adjust(sign){
      let by=Math.max(0,num(amount.value));
      if(sign<0){
        const used=Math.min(by,Math.max(0,num(temp.value)));
        temp.value=num(temp.value)-used;by-=used;
      }
      current.value=Math.min(hp.max,Math.max(0,num(current.value)+sign*by));amount.value='';
    }
    const row=node('div','pet-pair');
    row.append(btn('피해',()=>adjust(-1)),btn('회복',()=>adjust(1)));body.append(row);
    windowFor(v.d.title+' · HP',body,()=>{
      const cur=Math.max(0,Math.min(hp.max,num(current.value)));
      commit(v,{hp:{max:hp.max,cur,temp:Math.max(0,num(temp.value))},damage:v.i==null?hp.max-cur:undefined});
    });
  }
  function roll(v,title,mod){DiceRoller.rollCheck(mod,v.d.title+' · '+title)}
  function strike(v,a){
    const body=node('div','pet-form'),group=node('div','pet-pair');
    const step=a.traits?.includes('민첩')?4:5;
    const extra=field(body,'추가 수정치',0,'number');
    body.append(node('p','','다중 공격 페널티'),group);
    for(let i=0;i<3;i++){
      group.append(btn((i+1)+'차 명중 '+signed(a.hit-i*step),()=>{
        dialog.close();roll(v,a.name+' 명중',a.hit-i*step+num(extra.value));
      }));
    }
    windowFor(v.d.title+' · '+a.name,body);
  }
  function skills(v){
    const body=node('div','pet-skill-grid');
    for(const s of v.d.skills){
      const b=btn('',()=>{dialog.close();roll(v,s.name,s.total)},'pet-choice');
      b.append(node('strong','',s.name+' '+signed(s.total)),node('small','',stats[s.attr]+' '+signed(s.mod)+'   숙련 +'+s.prof+'   기타 '+signed(s.adj)));
      body.append(b);
    }
    windowFor(v.d.title+' · 기술',body);
  }
  const attrLine=d=>Object.entries(stats).map(([k,name])=>name+' '+signed(d[k])).join('   ');
  function block(v){
    const d=v.d,body=node('div','pet-info');
    const lines=[d.category,d.size+' · '+d.move+' · '+d.senses,'AC '+d.ac+'   HP '+d.hp.cur+'/'+d.hp.max,
      Object.keys(saves).map(k=>saves[k]+' '+signed(d[k])).join('   ')];
    if(!v.fam)lines.push(attrLine(d));
    lines.push(d.skills.filter(s=>s.prof>0&&(!v.fam||s.mod)).map(s=>s.name+' '+signed(s.total)).join(', '));
    for(const a of d.attacks)lines.push([a.name,signed(a.hit),a.dmg,a.type,...(a.traits||[])].join(' '));
    if(v.fam)lines.push(...d.locked.map(x=>x.name),...(v.p.familiarAbilities||[]).slice(0,d.limit).filter(Boolean).map(id=>ability(id)?.name||id));
    if(d.support)lines.push('지원 혜택 · '+d.support);
    for(const line of lines.filter(Boolean))body.append(node('p','',line));
    windowFor(d.title+' · 능력치 요약',body);
  }
  function gear(v,armor){
    const options=PF2eData.all('equipment').filter(x=>x.system.traits?.value?.includes('companion')&&((x.type==='armor')===armor)).map(PF2eEquip.toLegacy);
    const rows=options.map(x=>({id:x.id,name:esc(x.name_ko),nameEn:esc(x.name_en),desc:()=>
      (armor?'방어도 +'+x.ac_bonus+' · 민첩 상한 +'+x.dex_cap+' · 판정 '+x.check_penalty+' · 속도 '+x.speed_penalty+'피트<br>':'')+resolveDescRefs(x.desc||'')}));
    if(armor)rows.unshift({id:'none',name:'비무장',desc:'마갑을 벗습니다.'});
    if(!options.length)return windowFor('동료 장비',node('p','pet-info','장비 자료를 불러오지 못했습니다. 잠시 후 다시 열어주세요.'));
    choose(armor?'마갑 선택':'동료 장비 추가',rows,armor?v.p.bardingData?.id||'none':null,id=>{
      const x=options.find(x=>x.id===id);
      if(armor)commit(v,{barding:x?.name_ko||null,bardingBroken:false,bardingData:x?{id,ac:x.ac_bonus,dex:x.dex_cap,check:x.check_penalty,speed:x.speed_penalty}:null});
      else commit(v,{gear:[...(v.p.gear||[]),id]});
    });
  }
  const aliases={fast:'fast-movement','manual-dex':'manual-dexterity','damage-avoid':'damage-avoidance','focused-rejuv':'focused-rejuvenation','major-resist':'major-resistance','master-form':'master-s-form','partner-crime':'partner-in-crime'};
  function ability(id){
    const f=PF2eClass.familiarAbility(aliases[id]||id);
    return f?{id:f.slug,name:f.name_ko,en:f.name_en,desc:f.desc_ko}:FAMILIAR_ABILITIES.find(a=>a.id===id);
  }
  function selectAbility(v,i){
    const ids=(v.p.familiarAbilities||[]).map(s=>aliases[s]||s);
    const used=new Set([...ids.slice(0,v.d.limit).filter((_,j)=>i!==j),...v.d.locked.map(a=>a.slug)]);
    const catalog=FAMILIAR_ABILITIES.slice(0,v.kind==='pet'?10:undefined).map(a=>ability(a.id)||a);
    if(v.kind!=='pet'){
      const common=['cantrip-connection','extra-reagents','extra-vial','familiar-focus','gills','item-delivery','lifelink','recall-familiar','restorative-familiar','share-senses','spell-battery','spell-delivery','spellcasting','valet'];
      for(const id of common){
        const entry=ability(id);
        if(entry&&!catalog.some(a=>a.id===id))catalog.push(entry);
      }
    }
    const rows=catalog.filter(a=>!used.has(a.id)).map(a=>({id:a.id,name:esc(a.name),nameEn:esc(a.en),desc:()=>resolveDescRefs(a.desc||'')}));
    if(ids[i])rows.unshift({id:'clear',name:'선택 해제',desc:'이 칸을 비웁니다.'});
    choose('능력 선택 · '+(i+1),rows,ids[i],id=>{
      ids[i]=id==='clear'?null:id;
      commit(v,{familiarAbilities:ids});
    });
  }
  function condition(v){
    const rows=CONDITIONS_DATA.map(x=>({id:x.id,name:esc(x.name),nameEn:esc(x.en),desc:esc(x.desc)}));
    choose('동료 상태이상',rows,null,id=>{
      const c=CONDITIONS_DATA.find(x=>x.id===id);
      setCondition(v,c,1);
    });
  }
  function setCondition(v,c,by){
    const conditions={...v.p.conditions};
    const value=Math.min(c.valued?c.max||99:1,num(conditions[c.name])+by);
    if(value>0)conditions[c.name]=value;else delete conditions[c.name];
    commit(v,{conditions});
  }
  const targets={ac:'방어도',hit:'명중',saves:'내성',perc:'지각',skills:'기술'};
  function buff(v){
    const body=node('div','pet-form'),name=field(body,'효과 이름',''),value=field(body,'수정치',1,'number');
    const row=node('div','pet-pair');
    let target='ac';
    for(const [k,label] of Object.entries(targets)){
      if(k==='hit'&&v.fam)continue;
      const b=btn(label,()=>{target=k;for(const x of row.children)x.setAttribute('aria-pressed',x===b)});
      b.setAttribute('aria-pressed',k===target);row.append(b);
    }
    body.append(row);
    windowFor('동료 효과 추가',body,()=>{
      if(!num(value.value)){value.focus();return false;}
      commit(v,{buffs:[...(v.p.buffs||[]),{target,name:name.value.trim()||'효과',value:num(value.value)}]});
    });
  }
  function render(){
    if(!host||_isNarrowLayout())return;
    const entries=roster();
    host.replaceChildren();
    if(entries.some(x=>x.kind==='animal'&&!x.c&&x.i==null)){
      host.append(node('p','pet-box pet-none','동물 동료 정보를 불러오는 중입니다.'));
      return;
    }
    if(!entries.length){
      host.append(node('p','pet-box pet-none','현재 레벨에는 동료가 없습니다. 빌드에서 재주나 클래스 특성으로 동물 동료 또는 사역마를 얻을 수 있습니다.'));
      return;
    }
    const v=entries.find(x=>x.key===selected)||entries[0],{p,d,fam}=v;
    selected=v.key;
    const tabs=node('nav','pet-nav');
    for(const entry of entries){
      const b=btn(entry.d.title,()=>{selected=entry.key;render();document.getElementById('right-content').scrollTop=0},'');
      b.setAttribute('aria-pressed',entry===v);tabs.append(b);
    }
    host.append(tabs);
    const section=cls=>{const n=node('section','pet-box '+cls);host.append(n);return n;};
    const commands=section('pet-tools');
    commands.append(btn('동료 편집',()=>edit(v)),btn('능력치 요약',()=>block(v)),btn('기술 보기',()=>skills(v)));
    if(!fam)commands.append(btn('장비 추가',()=>gear(v,false)),btn('마갑',()=>gear(v,true)));
    const vitals=section('pet-vitals');
    const details=node('div','pet-health');
    const hp=btn('HP '+d.hp.cur+' / '+d.hp.max+(d.hp.temp?'  (임시 +'+d.hp.temp+')':''),()=>hpWindow(v),'pet-gauge');
    hp.style.setProperty('--filled',(d.hp.max?100*d.hp.cur/d.hp.max:0)+'%');
    const ac=node('div','ac-shield',d.ac);
    ac.title='방어도';ac.setAttribute('aria-label','방어도 '+d.ac);
    details.append(ac,hp,node('div','pet-armor',fam?d.move:(d.barding||'비무장')+(p.bardingBroken?' · 파손':'')));
    vitals.append(details);
    if(!fam){
      const attributes=node('div','pet-attrs');
      for(const [k,name] of Object.entries(stats)){
        const line=node('span','',name);
        line.append(node('b','',signed(d[k]??0)));attributes.append(line);
      }
      vitals.append(attributes);
    }else{
      const abilities=section('pet-abilities');
      abilities.append(node('strong','','선택 능력'));
      for(const a of d.locked){
        abilities.append(btn(a.name+' · 고정',()=>windowFor(a.name,node('div','pet-info',String(a.desc).replace(/<[^>]+>/g,' '))),'pet-choice'));
      }
      for(let i=0;i<d.limit;i++){
        const id=p.familiarAbilities?.[i];
        const b=btn((i+1)+'. '+(ability(id)?.name||id||'미선택'),()=>selectAbility(v,i),'pet-choice');
        b.dataset.slot=i;abilities.append(b);
      }
    }
    for(const a of d.attacks){
      const attack=section('pet-strike');
      attack.append(btn('굴리기',()=>strike(v,a)));
      const line=node('div','pet-attack');
      line.append(node('b','',a.name));
      const hit=btn('명중 '+signed(a.hit),()=>roll(v,a.name+' 명중',a.hit),'pet-roll');
      hit.prepend(PFUI.iconNode('die'));
      const damage=btn('피해 '+a.dmg,()=>DiceRoller.rollDamage(a.dmg,d.title+' · '+a.name+' 피해'),'pet-roll');
      damage.prepend(PFUI.iconNode('die'));
      line.append(hit,damage,node('small','',a.type));
      for(const t of a.traits||[])line.append(node('span','trait-tag',t));
      attack.append(line);
    }
    const checks=section('pet-saves');
    for(const [k,name] of Object.entries(saves)){
      const b=btn('',()=>roll(v,name,d[k]),'pet-roll');
      b.append(PFUI.iconNode('die'),node('b','',signed(d[k])),node('span','',name));checks.append(b);
    }
    const info=section('pet-info');
    function line(label,value){
      if(!value)return;
      const row=node('div','');
      row.append(node('b','',label+'  '),document.createTextNode(value));info.append(row);
    }
    if(d.category&&d.title!==d.category)line('종류',d.category);
    if(fam)line('외형',p.familiarForm);else line('속도',d.move);
    line('크기',d.size);line('감각',d.senses);
    if(d.support)line('지원 혜택','다음 자기 턴 시작 전까지 적용. '+d.support);
    if(p.barding)info.append(btn(p.bardingBroken?'마갑 수리':'마갑 파손',()=>commit(v,{bardingBroken:!p.bardingBroken})));
    (p.gear||[]).forEach((id,i)=>{
      const x=getGear(id);
      const r=node('div','pet-gear');
      const summary=btn(x?.name_ko||id,()=>{
        const desc=node('div','pet-info');
        desc.innerHTML=resolveDescRefs(x?.desc||'상세 설명이 없습니다.');
        windowFor(x?.name_ko||id,desc);
      },'pet-choice');
      r.append(summary,btn('제거',()=>commit(v,{gear:p.gear.filter((_,j)=>i!==j)})));info.append(r);
    });
    const effects=section('pet-effects');
    const buttons=node('div','pet-tools');
    buttons.append(btn('상태이상 추가',()=>condition(v)),btn('효과 추가',()=>buff(v)));effects.append(buttons);
    for(const [name,count] of Object.entries(p.conditions||{})){
      const c=CONDITIONS_DATA.find(x=>x.name===name);
      if(!count||!c)continue;
      const tag=node('span','pet-tag',name+(c.valued?' '+count:''));
      tag.title=c.desc||'';
      if(c.valued)tag.append(btn('+',()=>setCondition(v,c,1)),btn('−',()=>setCondition(v,c,-1)));
      tag.append(btn('해제',()=>setCondition(v,c,-count)));effects.append(tag);
    }
    (p.buffs||[]).forEach((x,i)=>{
      const tag=node('span','pet-tag',x.name+' · '+targets[x.target]+' '+signed(x.value));
      tag.append(btn('해제',()=>commit(v,{buffs:p.buffs.filter((_,j)=>i!==j)})));effects.append(tag);
    });
    const notes=section('pet-notes'),memo=node('textarea','');
    memo.value=p.notes||'';memo.placeholder='동료 메모';memo.setAttribute('aria-label','동료 메모');
    const record=btn('메모 저장',()=>{commit(v,{notes:memo.value},false);record.textContent='메모 반영됨'});
    memo.oninput=()=>{record.textContent='메모 저장';commit(v,{notes:memo.value},false)};
    notes.append(record,memo);
    if(v.i!=null&&v.kind==='custom')notes.append(btn('동료 삭제',()=>removePet(v.i)));
  }
  return {render,reset};
})();
