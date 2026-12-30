// 화면 검수용: 창을 하나씩 열어 찍고 크기, 단추, 남은 영어, Esc로 닫히는지를 적는다.
//   PF_PORT=8893 node tools/ui_windows.mjs <저장 폴더> pc|m [캐릭터=cleric-05] [창 이름,창 이름]
import fs from 'fs'; import path from 'path'; import { launch, openPage, HERE } from './oracle/lib.mjs';
const [out,kind,id='cleric-05']=process.argv.slice(2), M=kind==='m'; fs.mkdirSync(out,{recursive:true});
const w=n=>new Promise(r=>setTimeout(r,n)), b=await launch(), {p,log}=await openPage(b);
await p.setViewport({width:M?390:1360,height:M?844:850,isMobile:M,hasTouch:M}); await w(1000);
await p.waitForFunction(()=>typeof catalogsReady==='function'&&typeof selectMode==='function'); await p.evaluate(()=>selectMode('player')); await p.waitForFunction(()=>catalogsReady()&&_loadComplete,{timeout:60000}); await w(800);
await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'});
await p.evaluate(g=>{_resetSheetForSwitch();loadData(g);recalcAll();state.pets=[{name:'테스트',type:'늑대',ac:15,hp:{cur:5,max:10},speed:30,attacks:[]}];state.customLores=[{name:'검술 지식',rank:2}];state.equip.push({name:'나무 방패',_type:'shield',_equipped:true})},JSON.parse(fs.readFileSync(path.join(HERE,'golden',id+'.json'))).save); await w(500);
const row="setTimeout(()=>document.querySelector('#modal-options .opt-row')?.click(),250)";
const W={hp:"openHpModal()",shield:"openShieldHpModal()",rest:"openRestModal()",reset:"openResetModal()",speed:"openSpeedModal()",boost:"openBoostModal(1)",boost5:"openBoostModal(5)",lore:"openLoreModal()",bonus:"openBonusSpellsModal()",cgear:"openCustomCreateModal('gear','gear')",cweapon:"openCustomCreateModal('weapon','weapon')",carmor:"openCustomCreateModal('armor','armor')",cshield:"openCustomCreateModal('shield','shield')",bag:"editContainer()",pet:"editPet(0)",ac:"openProfInfo('ac')",skill:"openProfInfo('skill','religion')",aopt:"openArmorOptions()",roll:"DiceRoller.openBonusRollModal?DiceRoller.openBonusRollModal({category:'skill',label:'종교학',onConfirm(){}}):0",effects:"showSheetEffects()",gear:"openEquipBrowse();"+row,weapon:"openWeaponBrowse();"+row,cond:"openConditionModal();"+row,deity:"openDeityPicker();"+row,feat:"growthPickFeat(2,'classFeat','class');"+row,lang:"addLanguage()",skills:"growthPickSkillTrainingMulti()",changelog:"openChangelog()",bug:"openBugReport()",spell:"switchTab('spells')",act:"switchTab('actions')"};
const only=process.argv[5]?.split(',');
for(const k in W){ if(only&&!only.includes(k))continue; const r=await p.evaluate(c=>{try{(0,eval)(c);return 1}catch(e){return String(e)}},W[k]); if(r!==1)console.log(k,r); await w(600);
 await p.screenshot({path:`${out}/${kind}_${k}.png`});
 const s=await p.evaluate(()=>{const o=[...document.querySelectorAll('.modal-overlay:not(.hidden) .modal,dialog[open],.cl-panel,.br-panel')].filter(e=>e.offsetHeight).pop();if(!o)return null;const r=o.getBoundingClientRect();const en=[...new Set((o.innerText.match(/[A-Za-z]{3,}/g)||[]))].slice(0,8);return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height),'가로넘침'+(o.scrollWidth-o.clientWidth),[...o.querySelectorAll('.modal-footer button,footer button,.pf-dialog-foot button')].filter(b=>b.offsetWidth).map(b=>b.textContent+Math.round(b.offsetWidth)+'x'+b.offsetHeight).join(' '),en.join(',')]});
 if(s)console.log(kind,k,...s);
 await p.keyboard.press('Escape'); await w(80);
 const left=await p.evaluate(()=>[...document.querySelectorAll('.modal-overlay:not(.hidden),dialog[open],#changelog-modal.open,#bugreport-modal.open')].map(e=>e.id)); if(left.length){console.log('  Esc 안 닫힘',k,left);await p.evaluate(()=>{closeModal();document.querySelectorAll('dialog[open]').forEach(d=>d.close())})}
}
console.log('오류',log.slice(0,6)); await Promise.race([b.close(),w(3000)]);process.exit(0);
